package com.macromate.data;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;

/** As kept in the jsonb column, where the .NET API writes the keys with a capital letter. */
public record StoredListPlan(
        @JsonProperty("MealPlanId") UUID mealPlanId,
        @JsonProperty("Days") int days
) {}
