package com.macromate.accounts;

import com.macromate.data.*;
import com.macromate.sync.SyncStamp;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Fills a demo account: targets, 3 weeks of weight and waist, 3 recipes, a pantry, a plan and a week of journal. */
@Component
class DemoData {
    private static final int WEIGHT_DAYS = 21;

    private record DemoRecipe(String name, String nameEn, int prepTimeMin, String instructions, String instructionsEn, List<String> tags, List<Part> ingredients) {}

    private record Part(String food, double grams) {}

    /** Something eaten: how the plan stores it, plus the name and values the journal copies. */
    private record Eaten(StoredMealItem item, String name, Nutrition values) {}

    private record Meal(StoredMeal stored, List<Eaten> items) {}

    private record Nutrition(double kcal, double proteinG, double carbsG, double fatG, double fiberG, double sodiumMg) {
        static final Nutrition NONE = new Nutrition(0, 0, 0, 0, 0, 0);

        Nutrition plus(Food food, double grams) {
            var f = grams / 100;
            return new Nutrition(
                    kcal + food.getKcal() * f, proteinG + food.getProteinG() * f, carbsG + food.getCarbsG() * f,
                    fatG + food.getFatG() * f, fiberG + food.getFiberG() * f, sodiumMg + food.getSodiumMg() * f);
        }
    }

    private final EntityManager entities;
    private final SyncWriter writer;
    private final List<DemoRecipe> recipes;

    DemoData(EntityManager entities, SyncWriter writer, JsonMapper json) throws IOException {
        this.entities = entities;
        this.writer = writer;
        try (var file = new ClassPathResource("seed/demo-recipes.json").getInputStream()) {
            this.recipes = json.readValue(file, new TypeReference<>() {});
        }
    }

    void addTo(User user) {
        var english = LocaleContextHolder.getLocale().getLanguage().equals(Locale.ENGLISH.getLanguage());
        writer.write(stamp -> {
            new Filler(user, english, stamp).fill();
            return null;
        });
    }

    /** Holds what every row of one account needs. */
    private final class Filler {
        private final User user;
        private final boolean english;
        private final SyncStamp stamp;
        private final LocalDate today;

        Filler(User user, boolean english, SyncStamp stamp) {
            this.user = user;
            this.english = english;
            this.stamp = stamp;
            this.today = LocalDate.ofInstant(stamp.now(), ZoneOffset.UTC);
        }

        void fill() {
            addProfile();
            addWeights();
            addWaists();
            var cooked = recipes.stream().filter(recipe -> recipe.ingredients().stream().allMatch(part -> food(part.food()) != null)).map(this::addRecipe).toList();
            var dinner = new ArrayList<Eaten>();
            addSingle(dinner, "Somon", 150);
            addSingle(dinner, "Cartofi dulci", 200);
            addPantry();

            if (cooked.size() < recipes.size()) {
                return; // the starting foods aren't in the base, so there's nothing to make a plan of
            }
            var meals = new ArrayList<Meal>();
            meals.add(meal(text("Mic dejun", "Breakfast"), List.of(cooked.get(0))));
            meals.add(meal(text("Prânz", "Lunch"), List.of(cooked.get(1))));
            meals.add(meal(text("Gustare", "Snack"), List.of(cooked.get(2))));
            if (!dinner.isEmpty()) {
                meals.add(meal(text("Cină", "Dinner"), dinner));
            }
            var planId = addPlan(meals);
            for (var daysAgo = 6; daysAgo > 0; daysAgo--) {
                addDay(today.minusDays(daysAgo), planId, true, meals);
            }
            addDay(today, planId, false, meals.subList(0, 1));
        }

        private void addProfile() {
            var profile = new UserProfile();
            profile.setUserId(user.getId());
            profile.setSex("male");
            profile.setBirthYear(1994);
            profile.setHeightCm(178.0);
            profile.setWeightKg(77.0);
            profile.setActivityLevel("light");
            profile.setGoal("lose");
            profile.setGoalWeightKg(72.0);
            profile.setWeeklyRateKg(0.5);
            profile.setGoalStartWeightKg(78.0);
            profile.setGoalStartDate(today.minusDays(WEIGHT_DAYS));
            profile.setTargetKcal(1800.0);
            profile.setTargetProteinG(150.0);
            profile.setTargetCarbsG(165.0);
            profile.setTargetFatG(60.0);
            profile.setTargetFiberG(25.0);
            profile.setTargetSodiumMg(2000.0);
            add(profile, user.getId());
        }

        private void addWeights() {
            for (var i = 0; i <= WEIGHT_DAYS / 3; i++) {
                var weight = new WeightEntry();
                weight.setUserId(user.getId());
                weight.setDate(today.minusDays(WEIGHT_DAYS).plusDays(i * 3L));
                weight.setWeightKg(oneDecimal(78 - i * 0.2));
                add(weight, UUID.randomUUID());
            }
        }

        private void addWaists() {
            for (var i = 0; i <= WEIGHT_DAYS / 7; i++) {
                var waist = new Measurement();
                waist.setUserId(user.getId());
                waist.setDate(today.minusDays(WEIGHT_DAYS).plusDays(i * 7L));
                waist.setMeasure("waist");
                waist.setUnit("cm");
                waist.setValue(oneDecimal(88 - i * 0.5));
                add(waist, UUID.randomUUID());
            }
        }

        private Eaten addRecipe(DemoRecipe seed) {
            var total = Nutrition.NONE;
            var ingredients = new ArrayList<StoredIngredient>();
            for (var part : seed.ingredients()) {
                total = total.plus(food(part.food()), part.grams());
                ingredients.add(new StoredIngredient(SeedFoodIds.of(part.food()), part.grams(), null));
            }

            var recipe = new Recipe();
            recipe.setName(text(seed.name(), seed.nameEn()));
            recipe.setInstructions(text(seed.instructions(), seed.instructionsEn()));
            recipe.setPrepTimeMin(seed.prepTimeMin());
            recipe.setDifficulty("easy");
            recipe.setTags(seed.tags());
            recipe.setIngredientFoodIds(ingredients.stream().map(StoredIngredient::foodId).toList());
            addToKitchen(recipe, UUID.randomUUID());

            var variant = new RecipeVariant();
            variant.setRecipeId(recipe.getId());
            variant.setName((long) Math.rint(total.kcal()) + " kcal");
            variant.setServings(1);
            variant.setIngredients(ingredients);
            addToKitchen(variant, UUID.randomUUID());

            var item = new StoredMealItem(UUID.randomUUID(), "variant", variant.getId(), 1.0, null, null);
            return new Eaten(item, recipe.getName(), total);
        }

        private void addSingle(List<Eaten> meal, String name, double grams) {
            var food = food(name);
            if (food != null) {
                var item = new StoredMealItem(UUID.randomUUID(), "food", null, null, food.getId(), grams);
                var shown = english && food.getNameEn() != null && !food.getNameEn().isBlank() ? food.getNameEn() : food.getName();
                meal.add(new Eaten(item, shown, Nutrition.NONE.plus(food, grams)));
            }
        }

        private void addPantry() {
            var names = new LinkedHashSet<>(List.of("Somon", "Cartofi dulci"));
            recipes.forEach(recipe -> recipe.ingredients().forEach(part -> names.add(part.food())));
            for (var name : names) {
                if (food(name) != null) {
                    var item = new PantryItem();
                    item.setFoodId(food(name).getId());
                    addToKitchen(item, PantryIds.of(user.getKitchenId(), item.getFoodId()));
                }
            }
        }

        private static Meal meal(String label, List<Eaten> items) {
            return new Meal(new StoredMeal(UUID.randomUUID(), label, items.stream().map(Eaten::item).toList()), items);
        }

        private UUID addPlan(List<Meal> meals) {
            var plan = new MealPlan();
            plan.setName(text("Zi obișnuită", "Regular day"));
            plan.setMeals(meals.stream().map(Meal::stored).toList());
            addToKitchen(plan, UUID.randomUUID());
            return plan.getId();
        }

        private void addDay(LocalDate date, UUID planId, boolean completed, List<Meal> eaten) {
            var day = new DayPlan();
            day.setUserId(user.getId());
            day.setDate(date);
            day.setMealPlanId(planId);
            day.setCompletedAt(completed ? stamp.now() : null);
            add(day, UUID.randomUUID());
            for (var meal : eaten) {
                meal.items().forEach(item -> addToJournal(date, meal.stored().label(), item));
            }
        }

        private void addToJournal(LocalDate date, String mealLabel, Eaten eaten) {
            var entry = new JournalEntry();
            entry.setUserId(user.getId());
            entry.setDate(date);
            entry.setMealLabel(mealLabel);
            entry.setMealItemId(eaten.item().id());
            entry.setKind(eaten.item().kind());
            entry.setVariantId(eaten.item().variantId());
            entry.setServings(eaten.item().servings());
            entry.setFoodId(eaten.item().foodId());
            entry.setGrams(eaten.item().grams());
            entry.setName(eaten.name());
            entry.setKcal(oneDecimal(eaten.values().kcal()));
            entry.setProteinG(oneDecimal(eaten.values().proteinG()));
            entry.setCarbsG(oneDecimal(eaten.values().carbsG()));
            entry.setFatG(oneDecimal(eaten.values().fatG()));
            entry.setFiberG(oneDecimal(eaten.values().fiberG()));
            entry.setSodiumMg(Math.rint(eaten.values().sodiumMg()));
            add(entry, UUID.randomUUID());
        }

        /** Null when the base doesn't have it, or not anymore. */
        private Food food(String name) {
            var food = entities.find(Food.class, SeedFoodIds.of(name));
            return food == null || food.getDeletedAt() != null ? null : food;
        }

        private void addToKitchen(KitchenEntity row, UUID id) {
            row.setKitchenId(user.getKitchenId());
            row.setCreatedBy(user.getId());
            add(row, id);
        }

        private void add(SyncEntity row, UUID id) {
            row.setId(id);
            row.setCreatedAt(stamp.now());
            row.setUpdatedAt(stamp.now());
            row.setVersion(stamp.version());
            entities.persist(row);
        }

        private String text(String romanian, String inEnglish) {
            return english ? inEnglish : romanian;
        }

        private static double oneDecimal(double value) {
            return Math.rint(value * 10) / 10;
        }
    }
}
