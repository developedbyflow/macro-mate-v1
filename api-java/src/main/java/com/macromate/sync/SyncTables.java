package com.macromate.sync;

import com.macromate.sync.tables.*;
import java.util.Map;
import org.springframework.stereotype.Component;

/** The synced tables, by the name the app gives them. */
@Component
record SyncTables(
        FoodTable foods,
        RecipeTable recipes,
        RecipeVariantTable recipeVariants,
        MealPlanTable mealPlans,
        ShoppingListTable shoppingLists,
        PantryItemTable pantryItems,
        DayPlanTable dayPlans,
        JournalEntryTable journalEntries,
        UserProfileTable userProfiles,
        WeightEntryTable weightEntries
) {
    Map<String, SyncTable<?, ?>> byName() {
        return Map.of(
                "foods", foods,
                "recipes", recipes,
                "recipeVariants", recipeVariants,
                "mealPlans", mealPlans,
                "shoppingLists", shoppingLists,
                "pantryItems", pantryItems,
                "dayPlans", dayPlans,
                "journalEntries", journalEntries,
                "userProfiles", userProfiles,
                "weightEntries", weightEntries);
    }
}
