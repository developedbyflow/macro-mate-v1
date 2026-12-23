package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;
import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record FoodRow(
        UUID id,
        String name,
        String nameEn,
        String brand,
        String barcode,
        String category,
        Double kcal,
        Double proteinG,
        Double carbsG,
        Double fatG,
        Double fiberG,
        Double sodiumMg,
        Double unitWeightG,
        String glycemicGrade,
        String gradesReason,
        String gradesReasonEn,
        List<String> estimatedFields,
        String source,
        UUID photoId,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
    public FoodRow {
        name = orEmpty(name);
        category = orEmpty(category);
        kcal = orZero(kcal);
        proteinG = orZero(proteinG);
        carbsG = orZero(carbsG);
        fatG = orZero(fatG);
        fiberG = orZero(fiberG);
        sodiumMg = orZero(sodiumMg);
        estimatedFields = orEmpty(estimatedFields);
        source = or(source, "manual");
    }
}
