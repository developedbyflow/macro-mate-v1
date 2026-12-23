package com.macromate.foods;

import org.jspecify.annotations.Nullable;

record BarcodeProduct(String barcode, @Nullable String name, @Nullable String brand, NutritionValues values) {}
