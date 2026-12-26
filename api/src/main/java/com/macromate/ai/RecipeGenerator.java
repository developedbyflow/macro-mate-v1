package com.macromate.ai;

import static com.macromate.ai.PromptText.number;
import static com.macromate.ai.PromptText.row;
import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import com.macromate.common.Messages;
import com.macromate.data.Food;
import com.macromate.data.FoodCategories;
import com.macromate.data.FoodRepository;
import com.macromate.data.RecipeTagRepository;
import com.macromate.data.UserProfile;
import com.macromate.data.UserProfileRepository;
import com.macromate.data.UserRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/** Makes a recipe for a craving, only from foods the person can see and hasn't excluded, first from their pantry. A dish bought ready to eat is not an ingredient. */
@Service
@RequiredArgsConstructor
class RecipeGenerator {
    private static final List<String> DIFFICULTIES = List.of("easy", "medium", "hard");

    private final DeepSeek ai;
    private final UserRepository users;
    private final UserProfileRepository profiles;
    private final FoodRepository foods;
    private final RecipeTagRepository tags;
    private final Messages messages;

    private record Answer(
            String name, String instructions, Double prepTimeMin, String difficulty, Double servings, List<String> tags,
            List<Ingredient> ingredients, List<Missing> missing) {
        /** {@code food}: its index in the list we sent. */
        record Ingredient(Integer food, Double grams) {}

        record Missing(String name, Double grams) {}
    }

    RecipeDraft generate(UUID userId, RecipeGenerateRequest request) {
        if (!StringUtils.hasText(request.prompt()) || request.prompt().length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RecipePromptInvalid");
        }
        var kitchenId = users.getLoggedIn(userId).getKitchenId();
        var profile = profiles.findById(userId).orElseGet(UserProfile::new);
        var usable = foods.findUsableIn(kitchenId).stream()
                .filter(food -> !FoodCategories.READY_MEALS.equals(food.getCategory()))
                .filter(food -> !profile.getExcludedFoodIds().contains(food.getId()) && !profile.getExcludedCategories().contains(food.getCategory()))
                .toList();
        if (usable.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NoFoodsForRecipe");
        }

        var question = "Craving: " + request.prompt().strip() + "\nBudget: " + budget(request) + "\n\nFoods:\n" + list(usable, kitchenId, profile);
        var ofKitchen = tags.findNamesIn(kitchenId);
        var answer = ai.ask(userId, AiPrompts.recipeGenerate(ofKitchen), question, null, Answer.class);

        var gramsByFood = PromptText.each(answer.ingredients())
                .filter(i -> i.food() != null && i.food() >= 0 && i.food() < usable.size() && i.grams() != null && i.grams() > 0)
                .collect(Collectors.groupingBy(Answer.Ingredient::food, LinkedHashMap::new, Collectors.summingDouble(Answer.Ingredient::grams)));
        if (gramsByFood.isEmpty()) {
            throw DeepSeek.failed("AiUsedNoFoods");
        }
        var name = trimmed(answer.name());
        return new RecipeDraft(
                name.isEmpty() ? messages.get("DefaultRecipeName") : name,
                trimmed(answer.instructions()),
                whole(answer.prepTimeMin(), 20, 1440),
                DIFFICULTIES.contains(trimmed(answer.difficulty())) ? answer.difficulty().strip() : "easy",
                whole(answer.servings(), 1, 20),
                RecipeTagger.known(answer.tags(), ofKitchen),
                gramsByFood.entrySet().stream().map(e -> new RecipeDraft.Ingredient(usable.get(e.getKey()).getId(), Math.rint(e.getValue()))).toList(),
                PromptText.each(answer.missing())
                        .filter(m -> StringUtils.hasText(m.name()))
                        .map(m -> new RecipeDraft.Missing(m.name().strip(), m.grams() == null ? 0 : Math.rint(m.grams())))
                        .toList());
    }

    private static String budget(RecipeGenerateRequest request) {
        if (request.maxKcalPerServing() != null) {
            return "At most " + number(request.maxKcalPerServing()) + " kcal per serving.";
        }
        var left = request.remaining();
        if (left != null) {
            return "What the user still has today: %s kcal, %s g protein, %s g carbohydrates, %s g fat. One serving must fit inside it."
                    .formatted(number(left.kcal()), number(left.proteinG()), number(left.carbsG()), number(left.fatG()));
        }
        return "No strict budget; keep one serving reasonable (300-700 kcal).";
    }

    private String list(List<Food> usable, UUID kitchenId, UserProfile profile) {
        var pantry = foods.findIdsInPantry(kitchenId);
        return IntStream.range(0, usable.size()).mapToObj(i -> {
            var f = usable.get(i);
            return row(i, PromptText.name(f), f.getCategory(),
                    number(f.getKcal()), number(f.getProteinG()), number(f.getCarbsG()), number(f.getFatG()), number(f.getFiberG()),
                    pantry.contains(f.getId()) ? "pantry" : "", profile.getLikedFoodIds().contains(f.getId()) ? "liked" : "");
        }).collect(Collectors.joining("", "index|name|category|kcal|proteinG|carbsG|fatG|fiberG|pantry|liked\n", ""));
    }

    private static int whole(Double value, double usual, int max) {
        return (int) Math.clamp(Math.rint(value == null ? usual : value), 1, max);
    }
}
