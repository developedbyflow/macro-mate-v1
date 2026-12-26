package com.macromate.sync.tables;

import com.macromate.data.RecipeVariant;
import com.macromate.data.StoredIngredient;
import com.macromate.sync.rows.RecipeVariantRow;
import org.springframework.stereotype.Component;

@Component
public class RecipeVariantTable extends KitchenTable<RecipeVariant, RecipeVariantRow> {
    RecipeVariantTable() {
        super(RecipeVariant.class, RecipeVariantRow.class);
    }

    @Override
    protected String validate(RecipeVariantRow row) {
        if (isMissing(row.recipeId())) return "recipe-required";
        if (row.name().isBlank()) return "name-required";
        if (!inRange(row.servings(), 1, 100)) return "invalid-servings";
        if (row.ingredients().stream().anyMatch(i -> isMissing(i.foodId()) || !inRange(i.grams(), 0.1, 20000))) return "invalid-ingredient";
        return null;
    }

    @Override
    protected void copy(RecipeVariantRow row, RecipeVariant e) {
        e.setRecipeId(row.recipeId());
        e.setName(row.name());
        e.setServings(row.servings());
        e.setIngredients(row.ingredients().stream().map(i -> new StoredIngredient(i.foodId(), i.grams(), i.forFoodId())).toList());
    }

    @Override
    protected RecipeVariantRow toRow(RecipeVariant e) {
        return new RecipeVariantRow(
                e.getId(),
                e.getRecipeId(),
                e.getName(),
                e.getServings(),
                e.getIngredients().stream().map(i -> new RecipeVariantRow.Ingredient(i.foodId(), i.grams(), i.forFoodId())).toList(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
