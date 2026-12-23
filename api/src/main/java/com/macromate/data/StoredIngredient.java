package com.macromate.data;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;

/** As kept in the jsonb column, where the old .NET API wrote the keys with a capital letter. */
public record StoredIngredient(
        @JsonProperty("FoodId") UUID foodId,
        @JsonProperty("Grams") double grams
) {}
