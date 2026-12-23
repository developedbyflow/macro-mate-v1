package com.macromate.sync.rows;

import java.util.List;

/** What a field left out of the JSON becomes. */
final class Defaults {
    private Defaults() {}

    static double orZero(Double value) {
        return value == null ? 0 : value;
    }

    static String orEmpty(String value) {
        return value == null ? "" : value;
    }

    static <T> List<T> orEmpty(List<T> value) {
        return value == null ? List.of() : value;
    }

    static <T> T or(T value, T fallback) {
        return value == null ? fallback : value;
    }
}
