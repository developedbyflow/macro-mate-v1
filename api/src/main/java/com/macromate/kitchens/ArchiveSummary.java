package com.macromate.kitchens;

/** How many of each a kitchen holds. */
record ArchiveSummary(long foods, long recipes, long mealPlans, long savedMeals, long shoppingLists, long pantryItems) {

    boolean holdsNothing() {
        return foods + recipes + mealPlans + savedMeals + shoppingLists + pantryItems == 0;
    }
}
