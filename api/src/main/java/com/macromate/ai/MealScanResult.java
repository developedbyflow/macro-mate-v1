package com.macromate.ai;

import java.util.List;
import java.util.UUID;

/** {@code foods} are ours; {@code estimated} aren't, so their values come from the AI, for the whole portion. */
record MealScanResult(List<Known> foods, List<Estimated> estimated, String note) {
    /** {@code grams} as bought (dry rice, raw meat), like our values; {@code servedGrams} as seen on the plate. */
    record Known(UUID foodId, double grams, double servedGrams) {}

    record Estimated(String name, double grams, double kcal, double proteinG, double carbsG, double fatG, double fiberG, double sodiumMg) {}
}
