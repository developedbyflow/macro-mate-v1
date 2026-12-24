package com.macromate.ai;

import com.macromate.common.ApiException;
import com.macromate.data.Food;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;

/** The small pieces questions and answers are made of. */
final class PromptText {
    private static final int MAX_IMAGE_LENGTH = 8_000_000;

    private PromptText() {}

    /** One decimal at most, with a point: 12.5, 12, null. */
    static String number(Double value) {
        return value == null || !Double.isFinite(value) ? "null"
                : BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
    }

    static String row(Object... cells) {
        return Stream.of(cells).map(cell -> Objects.toString(cell, "")).collect(Collectors.joining("|", "", "\n"));
    }

    static String name(Food food) {
        var name = food.getBrand() == null ? food.getName() : food.getName() + " (" + food.getBrand() + ")";
        return food.isCooked() ? name + " [cooked]" : name;
    }

    static String trimmed(String text) {
        return text == null ? "" : text.strip();
    }

    /** The AI may leave a list out, or put nulls in it. */
    static <T> Stream<T> each(Collection<T> items) {
        return items == null ? Stream.empty() : items.stream().filter(Objects::nonNull);
    }

    static void requireImage(String dataUrl) {
        if (dataUrl == null || !dataUrl.startsWith("data:image/") || dataUrl.length() > MAX_IMAGE_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LabelPhotoInvalid");
        }
    }
}
