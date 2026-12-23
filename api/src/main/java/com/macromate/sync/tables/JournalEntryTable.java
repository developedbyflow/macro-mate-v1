package com.macromate.sync.tables;

import com.macromate.data.JournalEntry;
import com.macromate.sync.rows.JournalEntryRow;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class JournalEntryTable extends PersonalTable<JournalEntry, JournalEntryRow> {
    private static final Set<String> KINDS = Set.of("food", "variant");

    JournalEntryTable() {
        super(JournalEntry.class, JournalEntryRow.class);
    }

    @Override
    protected String validate(JournalEntryRow row) {
        if (row.date() == null) return "date-required";
        if (row.name().isBlank()) return "name-required";
        if (!KINDS.contains(row.kind())) return "invalid-kind";
        if (!inRange(row.kcal(), 0, 20000)) return "invalid-kcal";
        return null;
    }

    @Override
    protected void copy(JournalEntryRow row, JournalEntry e) {
        e.setDate(row.date());
        e.setMealLabel(row.mealLabel());
        e.setMealItemId(row.mealItemId());
        e.setKind(row.kind());
        e.setVariantId(row.variantId());
        e.setServings(row.servings());
        e.setFoodId(row.foodId());
        e.setGrams(row.grams());
        e.setName(row.name());
        e.setKcal(row.kcal());
        e.setProteinG(row.proteinG());
        e.setCarbsG(row.carbsG());
        e.setFatG(row.fatG());
        e.setFiberG(row.fiberG());
        e.setSodiumMg(row.sodiumMg());
    }

    @Override
    protected JournalEntryRow toRow(JournalEntry e) {
        return new JournalEntryRow(
                e.getId(),
                e.getDate(),
                e.getMealLabel(),
                e.getMealItemId(),
                e.getKind(),
                e.getVariantId(),
                e.getServings(),
                e.getFoodId(),
                e.getGrams(),
                e.getName(),
                e.getKcal(),
                e.getProteinG(),
                e.getCarbsG(),
                e.getFatG(),
                e.getFiberG(),
                e.getSodiumMg(),
                e.getUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
