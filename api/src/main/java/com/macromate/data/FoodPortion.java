package com.macromate.data;

import org.jspecify.annotations.Nullable;

/** A way to measure a food, like "large cup", 200 g. Without a name it is one piece. */
public record FoodPortion(@Nullable String name, @Nullable String nameEn, double grams) {
    public static final int MAX_NAME_LENGTH = 40;
}
