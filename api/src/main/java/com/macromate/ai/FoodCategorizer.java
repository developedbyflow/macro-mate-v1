package com.macromate.ai;

import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import com.macromate.data.FoodCategories;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Suggests only the category, with a much shorter question than {@link FoodEnricher}. */
@Service
@RequiredArgsConstructor
class FoodCategorizer {
    private final DeepSeek ai;

    private record Answer(String category) {}

    FoodCategorySuggestion suggest(UUID userId, FoodCategoryRequest food) {
        var name = trimmed(food.name());
        var nameEn = trimmed(food.nameEn());
        if (name.isEmpty() && nameEn.isEmpty() || name.length() > FoodNames.MAX_LENGTH || nameEn.length() > FoodNames.MAX_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FoodNameNeeded");
        }
        var question = Stream.of(name, nameEn, trimmed(food.brand()), trimmed(food.description()))
                .filter(text -> !text.isEmpty())
                .collect(Collectors.joining("\n"));
        var category = trimmed(ai.askSimple(userId, AiPrompts.foodCategory(), question, Answer.class).category());
        if (!FoodCategories.isValid(category)) {
            throw DeepSeek.failed("AiNoCategory");
        }
        return new FoodCategorySuggestion(category);
    }
}
