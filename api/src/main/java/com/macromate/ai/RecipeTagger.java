package com.macromate.ai;

import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import com.macromate.data.RecipeTagRepository;
import com.macromate.data.RecipeTags;
import com.macromate.data.UserRepository;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Suggests the tags of a recipe written by hand. {@link RecipeGenerator} gives its own recipes tags from the start. */
@Service
@RequiredArgsConstructor
class RecipeTagger {
    private static final int MAX_NAME_LENGTH = 200;
    private static final int MAX_INGREDIENTS = 40;

    private final DeepSeek ai;
    private final UserRepository users;
    private final RecipeTagRepository kitchenTags;

    private record Answer(List<String> tags) {}

    RecipeTagsSuggestion suggest(UUID userId, RecipeTagsRequest recipe) {
        var name = trimmed(recipe.name());
        if (name.isEmpty() || name.length() > MAX_NAME_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FoodNameNeeded");
        }
        var ingredients = PromptText.each(recipe.ingredients())
                .map(ingredient -> ingredient.substring(0, Math.min(ingredient.length(), MAX_NAME_LENGTH)).strip())
                .filter(ingredient -> !ingredient.isEmpty())
                .limit(MAX_INGREDIENTS)
                .collect(Collectors.joining(", "));
        var question = name
                + (ingredients.isEmpty() ? "" : "\nIngredients: " + ingredients)
                + (recipe.prepTimeMin() == null ? "" : "\nMinutes: " + recipe.prepTimeMin());
        var ofKitchen = kitchenTags.findNamesIn(users.getLoggedIn(userId).getKitchenId());
        var tags = known(ai.askSimple(userId, AiPrompts.recipeTags(ofKitchen), question, Answer.class).tags(), ofKitchen);
        if (tags.isEmpty()) {
            throw DeepSeek.failed("AiNoTags");
        }
        return new RecipeTagsSuggestion(tags);
    }

    /** The AI sometimes makes up a tag. */
    static List<String> known(List<String> tags, List<String> ofKitchen) {
        return PromptText.each(tags).map(String::strip).filter(tag -> RecipeTags.MEALS.containsKey(tag) || ofKitchen.contains(tag)).distinct().toList();
    }
}
