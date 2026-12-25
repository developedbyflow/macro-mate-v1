package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;
import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** {@code portions} is null only from a version of the app that doesn't know them, and then they stay as they are. */
public record FoodRow(
        UUID id,
        String name,
        @Nullable String nameEn,
        @Nullable String brand,
        @Nullable String description,
        @Nullable String barcode,
        @Nullable String country,
        String category,
        Boolean cooked,
        Double kcal,
        Double proteinG,
        Double carbsG,
        Double fatG,
        Double fiberG,
        Double sodiumMg,
        @Nullable List<Portion> portions,
        @Nullable String glycemicGrade,
        @Nullable String gradesReason,
        @Nullable String gradesReasonEn,
        List<String> estimatedFields,
        String source,
        @Nullable UUID photoId,
        UUID createdBy,
        @Nullable UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public FoodRow {
        name = orEmpty(name);
        category = orEmpty(category);
        cooked = or(cooked, false);
        kcal = orZero(kcal);
        proteinG = orZero(proteinG);
        carbsG = orZero(carbsG);
        fatG = orZero(fatG);
        fiberG = orZero(fiberG);
        sodiumMg = orZero(sodiumMg);
        estimatedFields = orEmpty(estimatedFields);
        source = or(source, "manual");
    }

    public record Portion(@Nullable String name, @Nullable String nameEn, Double grams) {
        public Portion {
            grams = orZero(grams);
        }
    }
}
