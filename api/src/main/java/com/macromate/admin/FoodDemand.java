package com.macromate.admin;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A food people added themselves: in how many kitchens, and whether the general base already has it. */
record FoodDemand(UUID foodId, String name, @Nullable String nameEn, @Nullable String brand, @Nullable String barcode, String category, boolean cooked, int kitchens, boolean inBase) {}
