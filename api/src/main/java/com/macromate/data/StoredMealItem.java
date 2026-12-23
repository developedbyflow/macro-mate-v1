package com.macromate.data;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;

/** As kept in the jsonb column, where the old .NET API wrote the keys with a capital letter. */
public record StoredMealItem(
        @JsonProperty("Id") UUID id,
        @JsonProperty("Kind") String kind,
        @JsonProperty("VariantId") UUID variantId,
        @JsonProperty("Servings") Double servings,
        @JsonProperty("FoodId") UUID foodId,
        @JsonProperty("Grams") Double grams
) {}
