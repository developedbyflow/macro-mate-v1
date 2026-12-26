package com.macromate.sync.tables;

import com.macromate.data.RecipeTag;
import com.macromate.data.RecipeTags;
import com.macromate.sync.rows.RecipeTagRow;
import org.springframework.stereotype.Component;

@Component
public class RecipeTagTable extends KitchenTable<RecipeTag, RecipeTagRow> {
    RecipeTagTable() {
        super(RecipeTag.class, RecipeTagRow.class);
    }

    @Override
    protected String validate(RecipeTagRow row) {
        if (row.name().isBlank()) return "name-required";
        return row.name().length() > RecipeTags.MAX_LENGTH ? "invalid-tag" : null;
    }

    @Override
    protected void copy(RecipeTagRow row, RecipeTag e) {
        e.setName(row.name());
    }

    @Override
    protected RecipeTagRow toRow(RecipeTag e) {
        return new RecipeTagRow(
                e.getId(),
                e.getName(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
