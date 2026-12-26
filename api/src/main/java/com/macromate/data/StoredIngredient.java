package com.macromate.data;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * As kept in the jsonb column, where the old .NET API wrote the keys with a capital letter.
 * {@code forFoodId}: the ingredient of the variant it goes on, for a spice, oil or sauce.
 */
public record StoredIngredient(
        @JsonProperty("FoodId") UUID foodId,
        @JsonProperty("Grams") double grams,
        @JsonProperty("ForFoodId") @Nullable UUID forFoodId
) {}
