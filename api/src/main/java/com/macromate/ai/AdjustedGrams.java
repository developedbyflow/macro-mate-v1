package com.macromate.ai;

import java.util.List;

/** {@code grams}: one for each ingredient of the question, in the same order. */
record AdjustedGrams(List<Double> grams) {}
