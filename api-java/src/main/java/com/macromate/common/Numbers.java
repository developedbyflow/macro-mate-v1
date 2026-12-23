package com.macromate.common;

public final class Numbers {
    private Numbers() {}

    public static double oneDecimal(double value) {
        return Math.rint(value * 10) / 10;
    }

    /** Between 0 and {@code max}, with one decimal; 0 when not known. For values we didn't work out ourselves. */
    public static double sane(Double value, double max) {
        return value == null || value.isNaN() ? 0 : oneDecimal(Math.clamp(value, 0, max));
    }
}
