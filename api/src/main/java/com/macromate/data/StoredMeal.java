package com.macromate.data;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import java.util.UUID;

/** As kept in the jsonb column, where the old .NET API wrote the keys with a capital letter. */
public record StoredMeal(
        @JsonProperty("Id") UUID id,
        @JsonProperty("Label") String label,
        @JsonProperty("Items") List<StoredMealItem> items
) {}
