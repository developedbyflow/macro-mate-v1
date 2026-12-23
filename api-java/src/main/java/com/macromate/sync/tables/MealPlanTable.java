package com.macromate.sync.tables;

import com.macromate.data.MealPlan;
import com.macromate.data.StoredMeal;
import com.macromate.data.StoredMealItem;
import com.macromate.sync.rows.MealPlanRow;
import org.springframework.stereotype.Component;

@Component
public class MealPlanTable extends KitchenTable<MealPlan, MealPlanRow> {
    MealPlanTable() {
        super(MealPlan.class, MealPlanRow.class);
    }

    @Override
    protected String validate(MealPlanRow row) {
        if (row.name().isBlank()) return "name-required";
        if (row.meals().size() > 5) return "too-many-meals";
        if (!row.meals().stream().flatMap(meal -> meal.items().stream()).allMatch(MealPlanTable::isValid)) return "invalid-meal-item";
        return null;
    }

    @Override
    protected void copy(MealPlanRow row, MealPlan e) {
        e.setName(row.name());
        e.setMeals(row.meals().stream().map(MealPlanTable::toStored).toList());
    }

    @Override
    protected MealPlanRow toRow(MealPlan e) {
        return new MealPlanRow(
                e.getId(),
                e.getName(),
                e.getMeals().stream().map(MealPlanTable::toMeal).toList(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }

    private static boolean isValid(MealPlanRow.Item item) {
        return switch (item.kind()) {
            case "variant" -> item.variantId() != null && item.servings() != null && item.servings() > 0 && item.servings() <= 50;
            case "food" -> item.foodId() != null && item.grams() != null && item.grams() > 0 && item.grams() <= 20000;
            default -> false;
        };
    }

    private static StoredMeal toStored(MealPlanRow.Meal meal) {
        return new StoredMeal(meal.id(), meal.label(), meal.items().stream()
                .map(i -> new StoredMealItem(i.id(), i.kind(), i.variantId(), i.servings(), i.foodId(), i.grams()))
                .toList());
    }

    private static MealPlanRow.Meal toMeal(StoredMeal meal) {
        return new MealPlanRow.Meal(meal.id(), meal.label(), meal.items().stream()
                .map(i -> new MealPlanRow.Item(i.id(), i.kind(), i.variantId(), i.servings(), i.foodId(), i.grams()))
                .toList());
    }
}
