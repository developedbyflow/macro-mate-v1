package com.macromate.ai;

import java.util.List;

/** {@code estimatedFields}: the values the AI guessed, not read from the label. The app marks them. */
record FoodEnrichResponse(
        String name, String nameEn,
        double kcal, double proteinG, double carbsG, double fatG, double fiberG, double sodiumMg,
        List<String> estimatedFields,
        String category, boolean cooked, String glycemicGrade, String reason, String reasonEn) {}
