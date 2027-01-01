package com.macromate.sync;

import static java.util.Map.entry;

import com.macromate.sync.tables.*;
import java.util.Map;
import org.springframework.stereotype.Component;

/** The synced tables, by the name the app gives them. */
@Component
record SyncTables(
        FoodTable foods,
        RecipeTable recipes,
        RecipeVariantTable recipeVariants,
        RecipeTagTable recipeTags,
        MealPlanTable mealPlans,
        SavedMealTable savedMeals,
        ShoppingListTable shoppingLists,
        PantryItemTable pantryItems,
        DayPlanTable dayPlans,
        JournalEntryTable journalEntries,
        UserProfileTable userProfiles,
        WeightEntryTable weightEntries,
        MeasurementTable measurements
) {
    Map<String, SyncTable<?, ?>> byName() {
        return Map.ofEntries(
                entry("foods", foods),
                entry("recipes", recipes),
                entry("recipeVariants", recipeVariants),
                entry("recipeTags", recipeTags),
                entry("mealPlans", mealPlans),
                entry("savedMeals", savedMeals),
                entry("shoppingLists", shoppingLists),
                entry("pantryItems", pantryItems),
                entry("dayPlans", dayPlans),
                entry("journalEntries", journalEntries),
                entry("userProfiles", userProfiles),
                entry("weightEntries", weightEntries),
                entry("measurements", measurements));
    }
}
