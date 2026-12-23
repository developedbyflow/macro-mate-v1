package com.macromate.admin;

import java.util.UUID;

/** A food people added themselves: in how many kitchens, and whether the general base already has it. */
record FoodDemand(UUID foodId, String name, String nameEn, String brand, String barcode, String category, int kitchens, boolean inBase) {}
