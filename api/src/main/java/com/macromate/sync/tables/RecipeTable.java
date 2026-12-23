package com.macromate.sync.tables;

import com.macromate.data.Recipe;
import com.macromate.sync.rows.RecipeRow;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class RecipeTable extends KitchenTable<Recipe, RecipeRow> {
    private static final Set<String> DIFFICULTIES = Set.of("easy", "medium", "hard");

    RecipeTable() {
        super(Recipe.class, RecipeRow.class);
    }

    @Override
    protected String validate(RecipeRow row) {
        if (row.name().isBlank()) return "name-required";
        if (!DIFFICULTIES.contains(row.difficulty())) return "invalid-difficulty";
        if (row.prepTimeMin() != null && !inRange(row.prepTimeMin(), 0, 1440)) return "invalid-prep-time";
        return null;
    }

    @Override
    protected void copy(RecipeRow row, Recipe e) {
        e.setName(row.name());
        e.setInstructions(row.instructions());
        e.setPrepTimeMin(row.prepTimeMin());
        e.setDifficulty(row.difficulty());
        e.setPhotoId(row.photoId());
        e.setIngredientFoodIds(row.ingredientFoodIds());
    }

    @Override
    protected RecipeRow toRow(Recipe e) {
        return new RecipeRow(
                e.getId(),
                e.getName(),
                e.getInstructions(),
                e.getPrepTimeMin(),
                e.getDifficulty(),
                e.getPhotoId(),
                e.getIngredientFoodIds(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
