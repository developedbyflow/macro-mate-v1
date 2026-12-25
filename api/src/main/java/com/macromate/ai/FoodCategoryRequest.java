package com.macromate.ai;

import org.jspecify.annotations.Nullable;

/** What is known about a food whose category nobody has chosen yet. One of the names is enough. */
record FoodCategoryRequest(@Nullable String name, @Nullable String nameEn, @Nullable String brand, @Nullable String description) {}
