package com.macromate.sync.tables;

import com.macromate.data.MealPlan;
import com.macromate.data.StoredMeal;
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
        if (!row.meals().stream().allMatch(meal -> MealItems.areValid(meal.items()))) return "invalid-meal-item";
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

    private static StoredMeal toStored(MealPlanRow.Meal meal) {
        return new StoredMeal(meal.id(), meal.label(), MealItems.toStored(meal.items()));
    }

    private static MealPlanRow.Meal toMeal(StoredMeal meal) {
        return new MealPlanRow.Meal(meal.id(), meal.label(), MealItems.toRow(meal.items()));
    }
}
