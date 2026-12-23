package com.macromate.sync.tables;

import com.macromate.data.SavedMeal;
import com.macromate.sync.rows.SavedMealRow;
import org.springframework.stereotype.Component;

@Component
public class SavedMealTable extends KitchenTable<SavedMeal, SavedMealRow> {
    SavedMealTable() {
        super(SavedMeal.class, SavedMealRow.class);
    }

    @Override
    protected String validate(SavedMealRow row) {
        if (row.name().isBlank()) return "name-required";
        return MealItems.areValid(row.items()) ? null : "invalid-meal-item";
    }

    @Override
    protected void copy(SavedMealRow row, SavedMeal e) {
        e.setName(row.name());
        e.setItems(MealItems.toStored(row.items()));
    }

    @Override
    protected SavedMealRow toRow(SavedMeal e) {
        return new SavedMealRow(
                e.getId(),
                e.getName(),
                MealItems.toRow(e.getItems()),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
