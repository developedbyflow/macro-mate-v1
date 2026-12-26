package com.macromate.ai;

import com.macromate.auth.CurrentUser;
import com.macromate.common.RateLimited;
import com.macromate.common.RateLimited.Limit;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
class AiController {
    private final DeepSeek ai;
    private final FoodEnricher foods;
    private final FoodNameTranslator foodNames;
    private final PortionTranslator portions;
    private final FoodCategorizer foodCategories;
    private final RecipeGenerator recipes;
    private final RecipeTagger recipeTags;
    private final GramsAdjuster grams;
    private final MealScanner meals;
    private final CurrentUser me;

    @GetMapping("/status")
    AiStatus status() {
        return new AiStatus(ai.isConfigured());
    }

    @RateLimited(Limit.AI)
    @PostMapping("/foods/enrich")
    FoodEnrichResponse enrichFood(@RequestBody FoodEnrichRequest request) {
        return foods.enrich(me.id(), request);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/foods/translate-name")
    FoodNames translateFoodName(@RequestBody FoodNames names) {
        return foodNames.translate(me.id(), names);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/foods/translate-portions")
    PortionNames translatePortions(@RequestBody PortionNames names) {
        return portions.translate(me.id(), names);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/foods/suggest-category")
    FoodCategorySuggestion suggestFoodCategory(@RequestBody FoodCategoryRequest request) {
        return foodCategories.suggest(me.id(), request);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/recipes/generate")
    RecipeDraft generateRecipe(@RequestBody RecipeGenerateRequest request) {
        return recipes.generate(me.id(), request);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/recipes/suggest-tags")
    RecipeTagsSuggestion suggestRecipeTags(@RequestBody RecipeTagsRequest request) {
        return recipeTags.suggest(me.id(), request);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/recipes/adjust-grams")
    AdjustedGrams adjustGrams(@RequestBody AdjustGramsRequest request) {
        return grams.adjust(me.id(), request);
    }

    @RateLimited(Limit.AI)
    @PostMapping("/meals/scan")
    MealScanResult scanMeal(@RequestBody MealScanRequest request) {
        return meals.scan(me.id(), request);
    }
}
