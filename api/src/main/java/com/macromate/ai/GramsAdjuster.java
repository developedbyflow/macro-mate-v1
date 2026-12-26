package com.macromate.ai;

import static com.macromate.ai.PromptText.number;
import static com.macromate.ai.PromptText.row;
import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Moves grams between the ingredients of a variant until it fits its name. The app works out the calories and brings them to the number asked for. */
@Service
@RequiredArgsConstructor
class GramsAdjuster {
    private static final int MAX_NAME_LENGTH = 200;
    private static final int MAX_INGREDIENTS = 60;

    private final DeepSeek ai;

    private record Answer(List<Ingredient> ingredients) {
        /** {@code index}: its place in the list we sent. */
        record Ingredient(Integer index, Double grams) {}
    }

    AdjustedGrams adjust(UUID userId, AdjustGramsRequest variant) {
        var goal = trimmed(variant.goal());
        var ingredients = PromptText.each(variant.ingredients()).toList();
        if (goal.isEmpty() || goal.length() > MAX_NAME_LENGTH || ingredients.size() < 2 || ingredients.size() > MAX_INGREDIENTS
                || ingredients.stream().anyMatch(i -> !(i.grams() > 0 && i.grams() <= 20000))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AdjustGramsInvalid");
        }

        var question = "Variant: " + oneLine(goal)
                + "\nCalories per serving: " + number(variant.kcalPerServing())
                + "\nServings: " + variant.servings()
                + "\n\n" + list(ingredients);
        var grams = ingredients.stream().map(AdjustGramsRequest.Ingredient::grams).collect(Collectors.toList());
        PromptText.each(ai.askSimple(userId, AiPrompts.adjustGrams(), question, Answer.class).ingredients())
                .filter(i -> i.index() != null && i.index() >= 0 && i.index() < grams.size() && i.grams() != null && Double.isFinite(i.grams()))
                .forEach(i -> grams.set(i.index(), near(ingredients.get(i.index()).grams(), i.grams())));
        if (IntStream.range(0, grams.size()).allMatch(i -> grams.get(i) == ingredients.get(i).grams())) {
            throw DeepSeek.failed("AiNoAdjustment", goal);
        }
        return new AdjustedGrams(grams);
    }

    /** It stays the same dish: nothing disappears and nothing takes over. */
    private static double near(double before, double after) {
        return after == before ? before : Math.max(1, Math.rint(Math.clamp(after, before / 5, before * 3)));
    }

    private static String list(List<AdjustGramsRequest.Ingredient> ingredients) {
        return IntStream.range(0, ingredients.size()).mapToObj(index -> {
            var i = ingredients.get(index);
            return row(index, oneLine(i.name()), oneLine(i.on()), number(i.grams()), number(i.kcal()), number(i.proteinG()), number(i.carbsG()), number(i.fatG()));
        }).collect(Collectors.joining("", "index|name|goes on|grams|kcal|proteinG|carbsG|fatG\n", ""));
    }

    private static String oneLine(String name) {
        var text = trimmed(name).replaceAll("[\\s|]+", " ");
        return text.substring(0, Math.min(text.length(), MAX_NAME_LENGTH));
    }
}
