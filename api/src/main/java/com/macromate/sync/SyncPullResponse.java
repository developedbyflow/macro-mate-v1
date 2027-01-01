package com.macromate.sync;

import com.macromate.sync.rows.*;
import java.util.List;
import java.util.UUID;

record SyncPullResponse(
        long cursor,
        UUID kitchenId,
        boolean canEditKitchen,
        List<Member> users,
        List<FoodRow> foods,
        List<RecipeRow> recipes,
        List<RecipeVariantRow> recipeVariants,
        List<RecipeTagRow> recipeTags,
        List<MealPlanRow> mealPlans,
        List<SavedMealRow> savedMeals,
        List<ShoppingListRow> shoppingLists,
        List<PantryItemRow> pantryItems,
        List<DayPlanRow> dayPlans,
        List<JournalEntryRow> journalEntries,
        List<UserProfileRow> userProfiles,
        List<WeightEntryRow> weightEntries,
        List<MeasurementRow> measurements
) {
    record Member(UUID id, String displayName) {}
}
