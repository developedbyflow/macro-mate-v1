package com.macromate.ai;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** The portions of a food that have a name in only one language, and the food they are for. */
record PortionNames(String food, List<PortionName> portions) {
    record PortionName(@Nullable String name, @Nullable String nameEn) {}
}
