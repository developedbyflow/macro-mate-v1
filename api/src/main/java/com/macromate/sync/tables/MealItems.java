package com.macromate.sync.tables;

import com.macromate.data.StoredMealItem;
import com.macromate.sync.rows.MealPlanRow;
import java.util.List;

/** What a meal is made of, the same in a plan and in a saved meal. */
final class MealItems {
    private MealItems() {}

    static boolean areValid(List<MealPlanRow.Item> items) {
        return items.stream().allMatch(MealItems::isValid);
    }

    static List<StoredMealItem> toStored(List<MealPlanRow.Item> items) {
        return items.stream()
                .map(i -> new StoredMealItem(i.id(), i.kind(), i.variantId(), i.servings(), i.foodId(), i.grams()))
                .toList();
    }

    static List<MealPlanRow.Item> toRow(List<StoredMealItem> items) {
        return items.stream()
                .map(i -> new MealPlanRow.Item(i.id(), i.kind(), i.variantId(), i.servings(), i.foodId(), i.grams()))
                .toList();
    }

    private static boolean isValid(MealPlanRow.Item item) {
        return switch (item.kind()) {
            case "variant" -> item.variantId() != null && item.servings() != null && item.servings() > 0 && item.servings() <= 50;
            case "food" -> item.foodId() != null && item.grams() != null && item.grams() > 0 && item.grams() <= 20000;
            default -> false;
        };
    }
}
