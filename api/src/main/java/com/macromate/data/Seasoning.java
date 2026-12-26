package com.macromate.data;

import java.util.UUID;

/** A spice, oil or sauce ({@code foodId}) that goes on another ingredient of the recipe ({@code forFoodId}). */
public record Seasoning(UUID foodId, UUID forFoodId) {}
