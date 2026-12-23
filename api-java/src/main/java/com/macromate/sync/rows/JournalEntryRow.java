package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;
import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record JournalEntryRow(
        UUID id,
        LocalDate date,
        String mealLabel,
        UUID mealItemId,
        String kind,
        UUID variantId,
        Double servings,
        UUID foodId,
        Double grams,
        String name,
        Double kcal,
        Double proteinG,
        Double carbsG,
        Double fatG,
        Double fiberG,
        Double sodiumMg,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
    public JournalEntryRow {
        mealLabel = orEmpty(mealLabel);
        kind = or(kind, "food");
        name = orEmpty(name);
        kcal = orZero(kcal);
        proteinG = orZero(proteinG);
        carbsG = orZero(carbsG);
        fatG = orZero(fatG);
        fiberG = orZero(fiberG);
        sodiumMg = orZero(sodiumMg);
    }
}
