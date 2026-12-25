package com.macromate.data;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public final class FoodCategories {
    /** A whole dish bought ready to eat, like a shaorma. */
    public static final String READY_MEALS = "ready_meals";

    /** Code → Romanian name, in the order the app shows them. */
    public static final Map<String, String> LABELS;

    static {
        var labels = new LinkedHashMap<String, String>();
        labels.put("vegetables", "legume");
        labels.put("starchy_vegetables", "legume cu amidon");
        labels.put("fruits", "fructe");
        labels.put("berries", "fructe de pădure");
        labels.put("poultry", "carne albă");
        labels.put("red_meat", "carne roșie");
        labels.put("cured_meats", "mezeluri");
        labels.put("fish_seafood", "pește și fructe de mare");
        labels.put("eggs", "ouă");
        labels.put("dairy", "lactate");
        labels.put("cheese", "brânzeturi");
        labels.put("grains_pasta", "cereale și paste");
        labels.put("bread_bakery", "pâine și panificație");
        labels.put("legumes", "leguminoase");
        labels.put("nuts_seeds", "nuci și semințe");
        labels.put("oils_fats", "uleiuri și grăsimi");
        labels.put("sauces_condiments", "sosuri și condimente");
        labels.put("sweets", "dulciuri și îndulcitori");
        labels.put("drinks", "băuturi");
        labels.put(READY_MEALS, "mâncare gata făcută");
        LABELS = Collections.unmodifiableMap(labels);
    }

    private FoodCategories() {}

    public static boolean isValid(String code) {
        return code != null && LABELS.containsKey(code);
    }
}
