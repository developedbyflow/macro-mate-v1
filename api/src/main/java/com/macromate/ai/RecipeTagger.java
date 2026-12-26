package com.macromate.ai;

import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import com.macromate.data.RecipeTags;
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
        var tags = known(ai.askSimple(userId, AiPrompts.recipeTags(), question, Answer.class).tags());
        if (tags.isEmpty()) {
            throw DeepSeek.failed("AiNoTags");
        }
        return new RecipeTagsSuggestion(tags);
    }

    /** The AI sometimes makes up a tag. */
    static List<String> known(List<String> tags) {
        return PromptText.each(tags).map(String::strip).filter(RecipeTags.CODES::containsKey).distinct().toList();
    }
}
