package com.macromate.ai;

import org.jspecify.annotations.Nullable;

/** The name of a food in each language. When asking for a translation, the missing one is empty. */
record FoodNames(@Nullable String name, @Nullable String nameEn) {
    /** As long as the column. */
    static final int MAX_LENGTH = 200;
}
