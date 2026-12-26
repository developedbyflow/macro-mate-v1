package com.macromate.data;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** The tags the app offers and translates. People can also write their own, which are kept as they are. */
public final class RecipeTags {
    public static final int MAX_COUNT = 20;
    public static final int MAX_LENGTH = 40;

    /** Code → when it fits, for the AI. The app has the same codes in {@code web/src/lib/recipe-tags.ts}. */
    public static final Map<String, String> CODES;

    static {
        var codes = new LinkedHashMap<String, String>();
        codes.put("breakfast", "eaten in the morning");
        codes.put("lunch", "a main meal at noon");
        codes.put("dinner", "a main meal in the evening");
        codes.put("snack", "small, between meals");
        codes.put("mediterranean", "cuisine");
        codes.put("romanian", "cuisine");
        codes.put("italian", "cuisine");
        codes.put("asian", "cuisine");
        codes.put("mexican", "cuisine");
        codes.put("international", "cuisine, for a dish that belongs to none of the others");
        codes.put("quick", "ready in at most 20 minutes");
        codes.put("to_go", "easy to carry in a box and good cold or reheated");
        codes.put("dessert", "sweet, eaten after a meal or as a treat");
        CODES = Collections.unmodifiableMap(codes);
    }

    private RecipeTags() {}
}
