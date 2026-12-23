package com.macromate.kitchens;

/** How many of each a kitchen holds. */
record ArchiveSummary(long foods, long recipes, long mealPlans, long shoppingLists, long pantryItems) {

    boolean holdsNothing() {
        return foods + recipes + mealPlans + shoppingLists + pantryItems == 0;
    }
}
