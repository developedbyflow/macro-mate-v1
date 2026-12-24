package com.macromate.ai;

import org.jspecify.annotations.Nullable;

/** The name of a food in each language. When asking for a translation, the missing one is empty. */
record FoodNames(@Nullable String name, @Nullable String nameEn) {}
