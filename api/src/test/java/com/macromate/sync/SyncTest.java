package com.macromate.sync;

import static com.macromate.ApiClient.delete;
import static com.macromate.ApiClient.upsert;
import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiTest;
import com.macromate.data.PantryIds;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class SyncTest extends ApiTest {

    private static JsonNode find(JsonNode rows, UUID id) {
        return StreamSupport.stream(rows.spliterator(), false)
                .filter(row -> row.get("id").asString().equals(id.toString()))
                .findFirst().orElse(null);
    }

    @Test
    void requestsWithoutLoginAreRejected() {
        assertThat(guest().get("/api/sync?since=0").status()).isEqualTo(401);
    }

    @Test
    void aFoodWrittenByAnAdminReachesEveryone() {
        var florin = login(ADMIN);
        var ana = newUser("Ana");
        var cursor = ana.pull(0).get("cursor").asLong();
        var id = UUID.randomUUID();

        florin.push(upsert("foods", id, Map.of("name", "Iaurt", "nameEn", "Yogurt", "category", "dairy", "kcal", 60, "estimatedFields", List.of("kcal"))));

        var pulled = ana.pull(cursor);
        var food = find(pulled.get("foods"), id);
        assertThat(food.get("name").asString()).isEqualTo("Iaurt");
        assertThat(food.get("nameEn").asString()).isEqualTo("Yogurt");
        assertThat(food.get("estimatedFields").get(0).asString()).as("until the admin confirms it").isEqualTo("kcal");
        assertThat(food.get("kitchenId").isNull()).isTrue();
        assertThat(pulled.get("cursor").asLong()).isGreaterThan(cursor);
    }

    @Test
    void aFoodWrittenByAUserStaysInTheirKitchen() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        ana.push(upsert("foods", id, Map.of("name", "Iaurt", "category", "dairy", "kcal", 60)));

        var mine = ana.pull(0);
        assertThat(find(mine.get("foods"), id).get("kitchenId")).isEqualTo(mine.get("kitchenId"));
        assertThat(find(newUser("Dan").pull(0).get("foods"), id)).isNull();
    }

    @Test
    void theGeneralBaseIsChangedOnlyByAdmins() {
        var ana = newUser("Ana");
        var id = UUID.fromString(ana.pull(0).get("foods").get(0).get("id").asString());

        assertThat(ana.push(upsert("foods", id, Map.of("name", "X", "category", "dairy")))).containsEntry(id, "not-owner");
        assertThat(ana.push(delete("foods", id))).containsEntry(id, "not-owner");
    }

    @Test
    void aFoodKeepsItsPortions() {
        var ana = newUser("Ana");
        var rice = UUID.randomUUID();
        var wrong = UUID.randomUUID();
        var rejected = ana.push(
                upsert("foods", rice, Map.of("name", "Orez", "category", "grains_pasta", "kcal", 365,
                        "portions", List.of(Map.of("name", "pumn", "grams", 40), Map.of("name", "cana mare", "nameEn", "large cup", "grams", 200)))),
                upsert("foods", wrong, Map.of("name", "Orez", "category", "grains_pasta", "kcal", 365, "portions", List.of(Map.of("name", "pumn")))));
        assertThat(rejected).as("without a weight").isEqualTo(Map.of(wrong, "invalid-portion"));

        // A version of the app from before the portions leaves them out.
        ana.push(upsert("foods", rice, Map.of("name", "Orez alb", "category", "grains_pasta", "kcal", 365)));
        var food = find(ana.pull(0).get("foods"), rice);
        assertThat(food.get("name").asString()).isEqualTo("Orez alb");
        assertThat(food.at("/portions/0/name").asString()).isEqualTo("pumn");
        assertThat(food.at("/portions/1/nameEn").asString()).isEqualTo("large cup");
        assertThat(food.at("/portions/1/grams").asDouble()).isEqualTo(200);

        ana.push(upsert("foods", rice, Map.of("name", "Orez alb", "category", "grains_pasta", "kcal", 365, "portions", List.of())));
        assertThat(find(ana.pull(0).get("foods"), rice).get("portions")).isEmpty();
    }

    @Test
    void aRecipeKeepsItsTagsAndDiet() {
        var ana = newUser("Ana");
        var soup = UUID.randomUUID();
        var blank = UUID.randomUUID();
        var wrongDiet = UUID.randomUUID();
        var rejected = ana.push(
                upsert("recipes", soup, Map.of("name", "Supa", "tags", List.of("lunch", "de post"), "diet", "vegan")),
                upsert("recipes", blank, Map.of("name", "Supa", "tags", List.of(" "))),
                upsert("recipes", wrongDiet, Map.of("name", "Supa", "diet", "omnivore")));
        assertThat(rejected).isEqualTo(Map.of(blank, "invalid-tag", wrongDiet, "invalid-diet"));

        // A version of the app from before the tags leaves them out.
        ana.push(upsert("recipes", soup, Map.of("name", "Supa de rosii")));
        var recipe = find(ana.pull(0).get("recipes"), soup);
        assertThat(recipe.get("name").asString()).isEqualTo("Supa de rosii");
        assertThat(recipe.at("/tags/0").asString()).isEqualTo("lunch");
        assertThat(recipe.at("/tags/1").asString()).isEqualTo("de post");
        assertThat(recipe.get("diet").asString()).isEqualTo("vegan");

        ana.push(upsert("recipes", soup, Map.of("name", "Supa de rosii", "tags", List.of(), "diet", "pescatarian")));
        recipe = find(ana.pull(0).get("recipes"), soup);
        assertThat(recipe.get("tags")).isEmpty();
        assertThat(recipe.get("diet").asString()).isEqualTo("pescatarian");
    }

    @Test
    void aRecipeKeepsThePhotosOfItsStepsAndItsVideo() {
        var ana = newUser("Ana");
        var soup = UUID.randomUUID();
        var photo = UUID.randomUUID();
        var script = UUID.randomUUID();
        var noPhoto = UUID.randomUUID();
        var rejected = ana.push(
                upsert("recipes", soup, Map.of("name", "Supa", "instructions", "Taie.\nFierbe.", "stepPhotos", List.of(Map.of("step", 1, "photoId", photo)), "videoUrl", "https://example.com/supa")),
                upsert("recipes", script, Map.of("name", "Supa", "videoUrl", "javascript:alert(1)")),
                upsert("recipes", noPhoto, Map.of("name", "Supa", "stepPhotos", List.of(Map.of("step", 0)))));
        assertThat(rejected).isEqualTo(Map.of(script, "invalid-video", noPhoto, "invalid-step-photo"));

        // A version of the app from before them leaves them out.
        ana.push(upsert("recipes", soup, Map.of("name", "Supa de rosii", "instructions", "Taie.\nFierbe.")));
        var recipe = find(ana.pull(0).get("recipes"), soup);
        assertThat(recipe.at("/stepPhotos/0/step").asInt()).isEqualTo(1);
        assertThat(recipe.at("/stepPhotos/0/photoId").asString()).isEqualTo(photo.toString());
        assertThat(recipe.get("videoUrl").asString()).isEqualTo("https://example.com/supa");

        ana.push(upsert("recipes", soup, Map.of("name", "Supa de rosii", "stepPhotos", List.of(), "videoUrl", "")));
        recipe = find(ana.pull(0).get("recipes"), soup);
        assertThat(recipe.get("stepPhotos")).isEmpty();
        assertThat(recipe.get("videoUrl").asString()).isEmpty();
    }

    @Test
    void aFoodKeepsItsDescription() {
        var ana = newUser("Ana");
        var shaorma = UUID.randomUUID();
        var wrong = UUID.randomUUID();
        var rejected = ana.push(
                upsert("foods", shaorma, Map.of("name", "Shaorma", "description", "pui, cartofi", "category", "ready_meals", "kcal", 215)),
                upsert("foods", wrong, Map.of("name", "Pizza", "description", "a".repeat(501), "category", "ready_meals", "kcal", 260)));

        assertThat(rejected).isEqualTo(Map.of(wrong, "description-too-long"));
        assertThat(find(ana.pull(0).get("foods"), shaorma).get("description").asString()).isEqualTo("pui, cartofi");
    }

    @Test
    void aFoodKeepsTheCountryItWasBoughtIn() {
        var ana = newUser("Ana");
        var olympus = UUID.randomUUID();
        var banana = UUID.randomUUID();
        var wrong = UUID.randomUUID();
        var rejected = ana.push(
                upsert("foods", olympus, Map.of("name", "Iaurt grecesc", "brand", "Olympus", "country", "RO", "category", "dairy", "kcal", 120)),
                upsert("foods", banana, Map.of("name", "Banană", "category", "fruits", "kcal", 89)),
                upsert("foods", wrong, Map.of("name", "Ceva", "country", "România", "category", "dairy", "kcal", 10)));

        assertThat(rejected).isEqualTo(Map.of(wrong, "invalid-country"));
        var foods = ana.pull(0).get("foods");
        assertThat(find(foods, olympus).get("country").asString()).isEqualTo("RO");
        assertThat(find(foods, banana).get("country").isNull()).isTrue();
    }

    @Test
    void serverFieldsSentByTheClientAreIgnored() {
        var ana = newUser("Ana");
        var me = ana.pull(0).get("userProfiles").get(0).get("userId");
        var id = UUID.randomUUID();
        ana.push(upsert("recipes", id, Map.of("name", "Supă", "difficulty", "easy", "createdBy", UUID.randomUUID(), "kitchenId", UUID.randomUUID(), "version", 999999)));

        var pulled = ana.pull(0);
        var recipe = find(pulled.get("recipes"), id);
        assertThat(recipe.get("createdBy")).isEqualTo(me);
        assertThat(recipe.get("kitchenId")).isEqualTo(pulled.get("kitchenId"));
        assertThat(recipe.get("version").asLong()).isNotEqualTo(999999);
    }

    @Test
    void aDeletedRowComesBackMarkedAndStaysDeleted() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        var row = Map.of("name", "De șters", "difficulty", "easy");
        ana.push(upsert("recipes", id, row));
        var cursor = ana.pull(0).get("cursor").asLong();

        ana.push(delete("recipes", id));

        var changed = ana.pull(cursor).get("recipes");
        assertThat(changed).hasSize(1);
        assertThat(changed.get(0).get("deletedAt").isNull()).isFalse();
        assertThat(ana.push(upsert("recipes", id, row))).containsEntry(id, "deleted");
    }

    @Test
    void aFoodPutBackInThePantryComesBack() {
        var ana = newUser("Ana");
        var kitchen = UUID.fromString(ana.pull(0).get("kitchenId").asString());
        var food = UUID.randomUUID();
        var id = PantryIds.of(kitchen, food);
        var wrongId = UUID.randomUUID();

        assertThat(ana.push(upsert("pantryItems", id, Map.of("foodId", food)))).isEmpty();
        ana.push(delete("pantryItems", id));
        assertThat(ana.push(upsert("pantryItems", id, Map.of("foodId", food)))).isEmpty();

        assertThat(find(ana.pull(0).get("pantryItems"), id).get("deletedAt").isNull()).isTrue();
        assertThat(ana.push(upsert("pantryItems", wrongId, Map.of("foodId", food)))).containsEntry(wrongId, "cannot-create");
    }

    @Test
    void personalRowsStayWithTheirOwner() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var id = UUID.randomUUID();
        var entry = upsert("journalEntries", id, Map.of("date", "2026-10-04", "mealLabel", "Breakfast", "kind", "food", "name", "Măr", "kcal", 94));

        ana.push(entry);

        assertThat(find(ana.pull(0).get("journalEntries"), id).get("date").asString()).isEqualTo("2026-10-04");
        assertThat(find(dan.pull(0).get("journalEntries"), id)).isNull();
        assertThat(dan.push(entry)).containsEntry(id, "not-owner");
    }

    @Test
    void datesAreWrittenLikeTheDotnetApi() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        ana.push(upsert("dayPlans", id, Map.of("date", "2026-10-05", "completedAt", "2026-10-05T22:30:00.120+02:00")));

        assertThat(find(ana.pull(0).get("dayPlans"), id).get("completedAt").asString()).isEqualTo("2026-10-05T20:30:00.12+00:00");
    }

    @Test
    void impossibleValuesAreRejectedAndTheOthersSaved() {
        var ana = newUser("Ana");
        var me = UUID.fromString(ana.pull(0).get("userProfiles").get(0).get("userId").asString());
        var good = UUID.randomUUID();
        var light = UUID.randomUUID();
        var waist = UUID.randomUUID();
        var unnamed = UUID.randomUUID();
        var inches = UUID.randomUUID();
        var zero = UUID.randomUUID();
        var category = UUID.randomUUID();
        var notANumber = UUID.randomUUID();
        var unknown = UUID.randomUUID();

        var rejected = ana.push(
                upsert("weightEntries", good, Map.of("date", "2026-10-04", "weightKg", 83.6)),
                upsert("weightEntries", light, Map.of("date", "2026-10-04", "weightKg", 8.36)),
                upsert("measurements", waist, Map.of("date", "2026-10-04", "measure", "waist", "unit", "cm", "value", 92.5)),
                upsert("measurements", unnamed, Map.of("date", "2026-10-04", "measure", " ", "unit", "cm", "value", 92.5)),
                upsert("measurements", inches, Map.of("date", "2026-10-04", "measure", "Solduri", "unit", "in", "value", 40)),
                upsert("measurements", zero, Map.of("date", "2026-10-04", "measure", "Solduri", "unit", "cm", "value", 0)),
                upsert("foods", category, Map.of("name", "Ceva", "category", "nu-exista", "kcal", 10)),
                upsert("weightEntries", notANumber, Map.of("date", "2026-10-04", "weightKg", "mult")),
                upsert("userProfiles", me, Map.of("goal", "lose", "weeklyRateKg", 3)),
                upsert("altceva", unknown, Map.of()));

        assertThat(rejected).containsExactlyInAnyOrderEntriesOf(Map.of(
                light, "invalid-weight", unnamed, "invalid-measure", inches, "invalid-unit", zero, "invalid-value", category, "invalid-category", notANumber, "invalid-data",
                me, "invalid-weekly-rate", unknown, "unknown-table"));
        assertThat(find(ana.pull(0).get("weightEntries"), good).get("weightKg").asDouble()).isEqualTo(83.6);
        assertThat(find(ana.pull(0).get("measurements"), waist).get("value").asDouble()).isEqualTo(92.5);
    }

    @Test
    void theLastOfSeveralChangesToARowWins() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        ana.push(upsert("recipes", id, Map.of("name", "Prima")), upsert("recipes", id, Map.of("name", "A doua")));

        assertThat(find(ana.pull(0).get("recipes"), id).get("name").asString()).isEqualTo("A doua");
    }

    @Test
    void mealPlansAndVariantsAreStoredTheWayTheDotnetApiReadsThem() {
        var ana = newUser("Ana");
        var food = UUID.randomUUID();
        var plan = UUID.randomUUID();
        var variant = UUID.randomUUID();
        var item = Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", food, "grams", 120.5);
        assertThat(ana.push(
                upsert("mealPlans", plan, Map.of("name", "Plan A", "meals", List.of(Map.of("id", UUID.randomUUID(), "label", "Breakfast", "items", List.of(item))))),
                upsert("recipeVariants", variant, Map.of("recipeId", UUID.randomUUID(), "name", "500 kcal", "servings", 2, "ingredients", List.of(Map.of("foodId", food, "grams", 150)))))).isEmpty();

        var pulled = ana.pull(0);
        assertThat(find(pulled.get("mealPlans"), plan).at("/meals/0/items/0/grams").asDouble()).isEqualTo(120.5);
        assertThat(find(pulled.get("recipeVariants"), variant).at("/ingredients/0/foodId").asString()).isEqualTo(food.toString());

        assertThat(jdbc.sql("select meals->0->'Items'->0->>'FoodId' from meal_plans where id = ?").param(plan).query(String.class).single()).isEqualTo(food.toString());
        assertThat(jdbc.sql("select ingredients->0->>'FoodId' from recipe_variants where id = ?").param(variant).query(String.class).single()).isEqualTo(food.toString());
    }

    @Test
    void aSavedMealNeedsANameAndItemsWithAQuantity() {
        var ana = newUser("Ana");
        UUID good = UUID.randomUUID(), nameless = UUID.randomUUID(), empty = UUID.randomUUID();
        var item = Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", UUID.randomUUID(), "grams", 120.5);

        var rejected = ana.push(
                upsert("savedMeals", good, Map.of("name", "Prânz rapid", "items", List.of(item))),
                upsert("savedMeals", nameless, Map.of("name", " ", "items", List.of(item))),
                upsert("savedMeals", empty, Map.of("name", "Prânz", "items", List.of(Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", UUID.randomUUID())))));

        assertThat(rejected).isEqualTo(Map.of(nameless, "name-required", empty, "invalid-meal-item"));
        assertThat(find(ana.pull(0).get("savedMeals"), good).at("/items/0/grams").asDouble()).isEqualTo(120.5);
    }

    @Test
    void aKitchenStartsWithOneTagAndAddsOthers() {
        var ana = newUser("Ana");
        assertThat(ana.pull(0).get("recipeTags").valueStream().map(tag -> tag.get("name").asString())).containsExactly("desert");

        UUID added = UUID.randomUUID(), nameless = UUID.randomUUID(), tooLong = UUID.randomUUID();
        var rejected = ana.push(
                upsert("recipeTags", added, Map.of("name", "de post")),
                upsert("recipeTags", nameless, Map.of("name", " ")),
                upsert("recipeTags", tooLong, Map.of("name", "a".repeat(41))));
        assertThat(rejected).isEqualTo(Map.of(nameless, "name-required", tooLong, "invalid-tag"));

        assertThat(ana.push(upsert("recipeTags", added, Map.of("name", "pentru post")))).isEmpty();
        assertThat(find(ana.pull(0).get("recipeTags"), added).get("name").asString()).isEqualTo("pentru post");
        assertThat(newUser("Dan").push(upsert("recipeTags", added, Map.of("name", "furată")))).containsEntry(added, "not-owner");
    }

    @Test
    void aSeasoningKnowsWhatItGoesOn() {
        var ana = newUser("Ana");
        UUID turkey = UUID.randomUUID(), salt = UUID.randomUUID(), dish = UUID.randomUUID(), broken = UUID.randomUUID(), variant = UUID.randomUUID();

        var rejected = ana.push(
                upsert("recipes", dish, Map.of("name", "Curcan", "ingredientFoodIds", List.of(turkey, salt), "seasonings", List.of(Map.of("foodId", salt, "forFoodId", turkey)))),
                upsert("recipes", broken, Map.of("name", "Curcan", "seasonings", List.of(Map.of("foodId", salt)))),
                upsert("recipeVariants", variant, Map.of("recipeId", dish, "name", "500 kcal", "servings", 1, "ingredients",
                        List.of(Map.of("foodId", turkey, "grams", 180), Map.of("foodId", salt, "grams", 1, "forFoodId", turkey)))));
        assertThat(rejected).isEqualTo(Map.of(broken, "invalid-seasoning"));

        // From an app that doesn't know them.
        ana.push(upsert("recipes", dish, Map.of("name", "Curcan cu orez", "ingredientFoodIds", List.of(turkey, salt))));
        var pulled = ana.pull(0);
        assertThat(find(pulled.get("recipes"), dish).at("/seasonings/0/forFoodId").asString()).isEqualTo(turkey.toString());
        assertThat(find(pulled.get("recipeVariants"), variant).at("/ingredients/0/forFoodId").isNull()).isTrue();
        assertThat(find(pulled.get("recipeVariants"), variant).at("/ingredients/1/forFoodId").asString()).isEqualTo(turkey.toString());

        ana.push(upsert("recipes", dish, Map.of("name", "Curcan", "ingredientFoodIds", List.of(turkey, salt), "seasonings", List.of())));
        assertThat(find(ana.pull(0).get("recipes"), dish).get("seasonings")).isEmpty();
    }

    @Test
    void tooManyChangesAreRefused() {
        var changes = IntStream.rangeClosed(0, 2000).mapToObj(_ -> delete("recipes", UUID.randomUUID())).toList();
        var response = newUser("Ana").post("/api/sync", Map.of("changes", changes));

        assertThat(response.status()).isEqualTo(413);
        assertThat(response.detail()).isEqualTo("Prea multe modificări într-o singură cerere.");
    }
}
