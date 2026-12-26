package com.macromate.ai;

import static com.macromate.ApiClient.upsert;
import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiClient;
import com.macromate.ApiClient.Response;
import com.macromate.ApiTest;
import com.macromate.data.PantryIds;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class AiTest extends ApiTest {
    private static final String IMAGE = "data:image/jpeg;base64,AAAA";
    private static final String NOTHING_SEEN = "{\"items\": [], \"note\": \"\"}";

    private static Response scan(ApiClient client) {
        return client.post("/api/ai/meals/scan", Map.of("imageDataUrl", IMAGE));
    }

    private static Response enrich(ApiClient client, String name, Map<String, Double> values, String label) {
        var food = new HashMap<String, Object>();
        food.put("name", name);
        food.put("values", values);
        food.put("labelImageDataUrl", label);
        return client.post("/api/ai/foods/enrich", food);
    }

    private static Response translate(ApiClient client, String name, String nameEn) {
        var names = new HashMap<String, Object>();
        names.put("name", name);
        names.put("nameEn", nameEn);
        return client.post("/api/ai/foods/translate-name", names);
    }

    private static Response generate(ApiClient client, String prompt) {
        return client.post("/api/ai/recipes/generate", Map.of("prompt", prompt));
    }

    private static UUID addFood(ApiClient client, String name, String category) {
        var id = UUID.randomUUID();
        assertThat(client.push(upsert("foods", id, Map.of("name", name, "category", category, "kcal", 123.45, "source", "manual")))).isEmpty();
        return id;
    }

    /** The number our list gave this food. */
    private int indexOf(String name) {
        return deepSeek.lastText().lines().filter(line -> line.contains("|" + name + "|")).mapToInt(line -> Integer.parseInt(line.substring(0, line.indexOf('|')))).findFirst().orElseThrow();
    }

    private int used(ApiClient client) {
        var id = UUID.fromString(client.get("/api/auth/me").body().get("id").asString());
        return jdbc.sql("select coalesce(sum(count), 0) from ai_usage where user_id = ?").param(id).query(Integer.class).single();
    }

    // The food form

    @Test
    void fillsInOnlyWhatIsMissingAboutAFood() {
        deepSeek.answers("""
                {"name": "Alt nume", "nameEn": " Greek yogurt ", "kcal": 500, "proteinG": 9.96, "carbsG": 250, "fatG": -3, "fiberG": null, "sodiumMg": "41",
                 "fromLabel": ["proteinG"], "category": "dairy", "glycemicGrade": " b ", "reason": " Are lactoză. ", "reasonEn": "It has lactose."}""");

        var food = enrich(newUser("Ana"), " Iaurt grecesc ", Map.of("kcal", 97.25), IMAGE).body();

        assertThat(food.get("name").asString()).isEqualTo("Iaurt grecesc");
        assertThat(food.get("nameEn").asString()).isEqualTo("Greek yogurt");
        assertThat(food.get("kcal").asDouble()).as("typed, so kept").isEqualTo(97.25);
        assertThat(food.get("proteinG").asDouble()).isEqualTo(10);
        assertThat(food.get("carbsG").asDouble()).as("no more than 100 g in 100 g").isEqualTo(100);
        assertThat(food.get("fatG").asDouble()).isZero();
        assertThat(food.get("fiberG").asDouble()).isZero();
        assertThat(food.get("sodiumMg").asDouble()).isEqualTo(41);
        assertThat(food.get("estimatedFields").valueStream().map(f -> f.asString())).containsExactly("carbsG", "fatG", "fiberG", "sodiumMg");
        assertThat(food.get("category").asString()).isEqualTo("dairy");
        assertThat(food.get("glycemicGrade").asString()).isEqualTo("B");
        assertThat(food.get("reason").asString()).isEqualTo("Are lactoză.");

        assertThat(deepSeek.lastKey()).isEqualTo("Bearer test-key");
        assertThat(deepSeek.lastPrompt()).contains("vegetables (legume), starchy_vegetables (legume cu amidon)").doesNotContain("{categories}");
        assertThat(deepSeek.lastText()).contains("Romanian name: Iaurt grecesc\nEnglish name: (unknown)", "kcal=97.3, proteinG=null", "The nutrition label photo is attached.");
        assertThat(deepSeek.lastQuestion().at("/messages/1/content/1/image_url/url").asString()).isEqualTo(IMAGE);
    }

    @Test
    void ignoresACategoryOrGradeThatDoesNotExist() {
        deepSeek.answers("{\"category\": \"pizza\", \"glycemicGrade\": \"Z\"}");
        var food = enrich(newUser("Ana"), "Ceva", Map.of(), null).body();
        assertThat(food.get("category").asString()).isEmpty();
        assertThat(food.get("glycemicGrade").asString()).isEqualTo("B");
        assertThat(food.get("estimatedFields")).hasSize(6);
    }

    @Test
    void knowsTheStateSomeoneChoseAndGuessesItOtherwise() {
        var ana = newUser("Ana");
        deepSeek.answers("{\"category\": \"legumes\", \"cooked\": true}");
        assertThat(enrich(ana, "Năut la conservă", Map.of(), null).body().get("cooked").asBoolean()).isTrue();
        assertThat(deepSeek.lastText()).contains("State: (unknown)");

        var uncooked = ana.post("/api/ai/foods/enrich", Map.of("name", "Năut", "cooked", false)).body();
        assertThat(uncooked.get("cooked").asBoolean()).as("chosen, so kept").isFalse();
        assertThat(deepSeek.lastText()).contains("State: raw or dry");
    }

    @Test
    void estimatesFromTheDescription() {
        var ana = newUser("Ana");
        deepSeek.answers("{\"category\": \"ready_meals\"}");
        ana.post("/api/ai/foods/enrich", Map.of("name", "Shaorma", "description", " pui, cartofi, fără sos "));
        assertThat(deepSeek.lastText()).contains("Description: pui, cartofi, fără sos\n");
        enrich(ana, "Shaorma", Map.of(), null);
        assertThat(deepSeek.lastText()).contains("Description: (unknown)\n");
    }

    @Test
    void translatesOnlyTheMissingName() {
        var ana = newUser("Ana");
        deepSeek.answers("{\"name\": \" Iaurt grecesc \"}");
        var names = translate(ana, "", " Greek yogurt ").body();

        assertThat(names.get("name").asString()).isEqualTo("Iaurt grecesc");
        assertThat(names.get("nameEn").asString()).isEqualTo("Greek yogurt");
        assertThat(deepSeek.lastPrompt()).contains("from English to Romanian", "JSON");
        assertThat(deepSeek.lastText()).isEqualTo("Greek yogurt");
        assertThat(deepSeek.lastQuestion().at("/thinking/type").asString()).as("thinking costs tokens").isEqualTo("disabled");

        deepSeek.answers("{\"name\": \"Blueberries\"}");
        assertThat(translate(ana, "Afine", null).body().get("nameEn").asString()).isEqualTo("Blueberries");
        assertThat(deepSeek.lastPrompt()).contains("from Romanian to English");

        var before = deepSeek.questions();
        assertThat(translate(ana, "Afine", "Blueberries").status()).isEqualTo(200);
        assertRefused(translate(ana, " ", null), 400, "Dă un nume de cel mult 200 de caractere.");
        assertRefused(translate(ana, "a".repeat(201), null), 400, "Dă un nume de cel mult 200 de caractere.");
        assertThat(deepSeek.questions()).as("nothing to ask").isEqualTo(before);
        assertThat(used(ana)).isEqualTo(2);

        deepSeek.answers("{\"name\": \" \"}");
        assertRefused(translate(ana, "Afine", null), 502, "DeepSeek a trimis un răspuns gol.");
    }

    @Test
    void translatesThePortionsOfAFoodTogether() {
        var ana = newUser("Ana");
        var url = "/api/ai/foods/translate-portions";
        var rice = Map.of("food", "Orez", "portions", List.of(Map.of("name", "pumn"), Map.of("name", "large cup")));
        deepSeek.answers("{\"names\": [{\"language\": \"ro\", \"translation\": \"handful\"}, {\"language\": \"en\", \"translation\": \" cana mare \"}]}");
        var portions = ana.post(url, rice).body().get("portions");

        assertThat(portions.at("/0/name").asString()).isEqualTo("pumn");
        assertThat(portions.at("/0/nameEn").asString()).isEqualTo("handful");
        assertThat(portions.at("/1/name").asString()).as("written in English in the Romanian app").isEqualTo("cana mare");
        assertThat(portions.at("/1/nameEn").asString()).isEqualTo("large cup");
        assertThat(deepSeek.lastText()).isEqualTo("Food: Orez\npumn\nlarge cup");
        assertThat(deepSeek.lastQuestion().at("/thinking/type").asString()).as("thinking costs tokens").isEqualTo("disabled");

        var before = deepSeek.questions();
        var message = "Trimite porții cu numele într-o singură limbă, de cel mult 40 de caractere.";
        assertRefused(ana.post(url, Map.of("food", "Orez", "portions", List.of())), 400, message);
        assertRefused(ana.post(url, Map.of("food", "Orez", "portions", List.of(Map.of("name", "pumn", "nameEn", "handful")))), 400, message);
        assertThat(deepSeek.questions()).as("nothing to ask").isEqualTo(before);
        assertThat(used(ana)).isEqualTo(1);

        deepSeek.answers("{\"names\": [{\"language\": \"ro\", \"translation\": \"handful\"}]}");
        assertRefused(ana.post(url, rice), 502, "DeepSeek a trimis un răspuns gol.");
    }

    @Test
    void suggestsACategoryFromTheList() {
        var ana = newUser("Ana");
        deepSeek.answers("{\"category\": \"cheese\"}");
        var food = Map.of("name", " Brânză topită ", "nameEn", "", "brand", "Hochland", "description", "felii");
        var suggested = ana.post("/api/ai/foods/suggest-category", food);

        assertThat(suggested.body().get("category").asString()).isEqualTo("cheese");
        assertThat(deepSeek.lastText()).isEqualTo("Brânză topită\nHochland\nfelii");
        assertThat(deepSeek.lastPrompt()).contains("cheese (brânzeturi)", "\"ready_meals\" is only for", "JSON").doesNotContain("{categories}", "{readyMeals}");
        assertThat(deepSeek.lastQuestion().at("/thinking/type").asString()).as("thinking costs tokens").isEqualTo("disabled");

        var before = deepSeek.questions();
        assertRefused(ana.post("/api/ai/foods/suggest-category", Map.of("name", " ")), 400, "Dă un nume de cel mult 200 de caractere.");
        assertRefused(ana.post("/api/ai/foods/suggest-category", Map.of("name", "a".repeat(201))), 400, "Dă un nume de cel mult 200 de caractere.");
        assertThat(deepSeek.questions()).as("nothing to ask").isEqualTo(before);
        assertThat(used(ana)).isEqualTo(1);

        deepSeek.answers("{\"category\": \"pets\"}");
        assertRefused(ana.post("/api/ai/foods/suggest-category", food), 502, "AI-ul nu a găsit o categorie potrivită. Alege tu una.");
    }

    // The recipe

    @Test
    void makesARecipeOnlyFromFoodsThePersonCanUse() {
        var ana = newUser("Ana");
        var userId = UUID.fromString(ana.get("/api/auth/me").body().get("id").asString());
        var tofu = addFood(ana, "Tofu afumat", "legumes");
        var disliked = addFood(ana, "Ceapa Anei", "vegetables");
        addFood(ana, "Shaorma Anei", "ready_meals");
        addFood(newUser("Dan"), "Tofu al lui Dan", "legumes");
        var kitchenId = UUID.fromString(ana.get("/api/kitchen").body().get("id").asString());
        assertThat(ana.push(
                upsert("pantryItems", PantryIds.of(kitchenId, tofu), Map.of("foodId", tofu)),
                upsert("userProfiles", userId, Map.of("excludedFoodIds", List.of(disliked), "excludedCategories", List.of("sweets"), "likedFoodIds", List.of(tofu))))).isEmpty();

        deepSeek.answers("{}");
        assertThat(generate(ana, "ceva cald").detail()).isEqualTo("DeepSeek n-a folosit niciun aliment din bază.");
        var list = deepSeek.lastText();
        assertThat(list).contains("Craving: ceva cald\nBudget: No strict budget", "|Tofu afumat|legumes|123.5|0|0|0|0|pantry|liked\n")
                .doesNotContain("Ceapa Anei", "Shaorma Anei", "Tofu al lui Dan", "|sweets|");

        var index = indexOf("Tofu afumat");
        deepSeek.answers("""
                {"name": " ", "instructions": "Taie.\\nPrăjește.", "prepTimeMin": 5000, "difficulty": "extreme", "servings": 0, "tags": ["dinner", " desert ", "dinner", "pets", null],
                 "ingredients": [{"food": %1$d, "grams": 100.2}, {"food": %1$d, "grams": 50}, {"food": 99999, "grams": 10}, {"food": -1, "grams": 10}, {"grams": 10}, null],
                 "missing": [{"name": " miso "}, {"name": ""}]}""".formatted(index));
        var recipe = generate(ana.speaking("en"), "ceva cald").body();

        assertThat(recipe.get("name").asString()).isEqualTo("New recipe");
        assertThat(recipe.get("prepTimeMin").asInt()).isEqualTo(1440);
        assertThat(recipe.get("difficulty").asString()).isEqualTo("easy");
        assertThat(recipe.get("servings").asInt()).isEqualTo(1);
        assertThat(recipe.get("tags").valueStream().map(JsonNode::asString)).containsExactly("dinner", "desert");
        assertThat(deepSeek.lastPrompt()).contains("\"desert\"").doesNotContain("{tagRules}", "{tags}");
        assertThat(recipe.get("ingredients")).hasSize(1);
        assertThat(recipe.at("/ingredients/0/foodId").asString()).isEqualTo(tofu.toString());
        assertThat(recipe.at("/ingredients/0/grams").asDouble()).isEqualTo(150);
        assertThat(recipe.get("missing")).hasSize(1);
        assertThat(recipe.at("/missing/0/name").asString()).isEqualTo("miso");
        assertThat(deepSeek.lastPrompt()).contains("the names in \"missing\" in English.");
    }

    @Test
    void theRecipeGetsTheBudgetOfThePerson() {
        var ana = newUser("Ana");
        deepSeek.answers("{}");
        var left = Map.of("kcal", 512.36, "proteinG", 40, "carbsG", 0, "fatG", 12.5);
        ana.post("/api/ai/recipes/generate", Map.of("prompt", "supă", "remaining", left));
        assertThat(deepSeek.lastText()).contains("What the user still has today: 512.4 kcal, 40 g protein, 0 g carbohydrates, 12.5 g fat.");
        ana.post("/api/ai/recipes/generate", Map.of("prompt", "supă", "maxKcalPerServing", 400, "remaining", left));
        assertThat(deepSeek.lastText()).contains("Budget: At most 400 kcal per serving.\n");
    }

    @Test
    void suggestsTheTagsOfARecipe() {
        var ana = newUser("Ana");
        ana.push(upsert("recipeTags", UUID.randomUUID(), Map.of("name", "de post")));
        deepSeek.answers("{\"tags\": [\"breakfast\", \"pets\", \" de post \"]}");
        var suggested = ana.post("/api/ai/recipes/suggest-tags", Map.of("name", " Omletă ", "ingredients", List.of("Ou", " ", "Spanac"), "prepTimeMin", 10));

        assertThat(suggested.body().get("tags").valueStream().map(JsonNode::asString)).containsExactly("breakfast", "de post");
        assertThat(deepSeek.lastText()).isEqualTo("Omletă\nIngredients: Ou, Spanac\nMinutes: 10");
        assertThat(deepSeek.lastPrompt()).contains("\"breakfast\" (eaten in the morning)", "\"de post\", \"desert\"", "JSON").doesNotContain("{tagRules}", "{tags}");

        assertRefused(ana.post("/api/ai/recipes/suggest-tags", Map.of("name", " ")), 400, "Dă un nume de cel mult 200 de caractere.");
        assertThat(used(ana)).isEqualTo(1);

        deepSeek.answers("{}");
        assertRefused(ana.post("/api/ai/recipes/suggest-tags", Map.of("name", "Omletă")), 502, "AI-ul nu a găsit etichete potrivite. Alege-le tu.");
    }

    @Test
    void movesGramsSoAVariantFitsItsName() {
        var ana = newUser("Ana");
        var turkey = Map.of("name", "Curcan", "grams", 200, "kcal", 107, "proteinG", 24, "carbsG", 0, "fatG", 1);
        var oil = Map.of("name", "Ulei|\n3|x", "on", "Curcan", "grams", 5, "kcal", 884, "proteinG", 0, "carbsG", 0, "fatG", 100);
        var potatoes = Map.of("name", "Cartofi", "grams", 220, "kcal", 77, "proteinG", 2, "carbsG", 17, "fatG", 0.1);
        var variant = Map.of("goal", " High protein ", "kcalPerServing", 427.4, "servings", 1, "ingredients", List.of(turkey, oil, potatoes));
        deepSeek.answers("""
                {"ingredients": [{"index": 0, "grams": 279.6}, {"index": 2, "grams": 1}, {"index": 7, "grams": 50}, {"index": 1}, null]}""");

        var grams = ana.post("/api/ai/recipes/adjust-grams", variant).body().get("grams");

        assertThat(grams.valueStream().map(JsonNode::asDouble)).as("the oil it left out stays, the potatoes don't disappear").containsExactly(280.0, 5.0, 44.0);
        assertThat(deepSeek.lastText()).isEqualTo("""
                Variant: High protein
                Calories per serving: 427.4
                Servings: 1

                index|name|goes on|grams|kcal|proteinG|carbsG|fatG
                0|Curcan||200|107|24|0|1
                1|Ulei 3 x|Curcan|5|884|0|0|100
                2|Cartofi||220|77|2|17|0.1
                """);

        deepSeek.answers("{\"ingredients\": [{\"index\": 0, \"grams\": 200}]}");
        assertRefused(ana.post("/api/ai/recipes/adjust-grams", variant), 502, "AI-ul nu a găsit ce grame să schimbe pentru „High protein”. Schimbă-le tu.");
        assertThat(used(ana)).isEqualTo(2);

        var alone = Map.of("goal", "High protein", "kcalPerServing", 400, "servings", 1, "ingredients", List.of(turkey));
        assertRefused(ana.post("/api/ai/recipes/adjust-grams", alone), 400, "Varianta are nevoie de un nume și de 2 până la 60 de ingrediente.");
        assertThat(used(ana)).as("refused before asking the AI").isEqualTo(2);
    }

    // The photo of a meal

    @Test
    void findsOurFoodsOnThePlateAndEstimatesTheRest() {
        var ana = newUser("Ana");
        var rice = addFood(ana, "Orez Anei", "grains_pasta");
        deepSeek.answers(NOTHING_SEEN);
        scan(ana);
        var index = indexOf("Orez Anei");
        deepSeek.answers("""
                {"items": [
                  {"food": %1$d, "name": "orez", "grams": 30, "servedGrams": 90},
                  {"food": %1$d, "name": "orez", "grams": 20.4},
                  {"food": null, "name": " sos ", "grams": 40, "servedGrams": 5000, "kcal": 99999, "fatG": 12.34, "sodiumMg": -1},
                  {"food": 99999, "name": "ou", "grams": 0.2, "kcal": 80},
                  {"food": null, "name": "", "grams": 10}, {"name": "aer", "grams": 0}, {"name": "abur"}],
                 "note": " Poate e unt. "}""".formatted(index));

        var meal = scan(ana).body();

        assertThat(meal.get("foods")).hasSize(1);
        assertThat(meal.at("/foods/0/foodId").asString()).isEqualTo(rice.toString());
        assertThat(meal.at("/foods/0/grams").asDouble()).isEqualTo(50);
        assertThat(meal.at("/foods/0/servedGrams").asDouble()).isEqualTo(110);
        assertThat(meal.get("estimated").valueStream().map(e -> e.get("name").asString())).containsExactly("sos", "ou");
        assertThat(meal.at("/estimated/0/grams").asDouble()).isEqualTo(3000);
        assertThat(meal.at("/estimated/0/kcal").asDouble()).isEqualTo(5000);
        assertThat(meal.at("/estimated/0/fatG").asDouble()).isEqualTo(12.3);
        assertThat(meal.at("/estimated/0/sodiumMg").asDouble()).isZero();
        assertThat(meal.at("/estimated/1/grams").asDouble()).isEqualTo(1);
        assertThat(meal.get("note").asString()).isEqualTo("Poate e unt.");
        assertThat(deepSeek.lastPrompt()).contains("a short name of the item in Romanian.");
    }

    // When it doesn't work

    @Test
    void saysWhatWentWrongWithTheAi() {
        var ana = newUser("Ana");
        deepSeek.answersRaw(402, "{\"error\": \"no money\"}");
        assertRefused(scan(ana), 502, "DeepSeek a răspuns 402.");
        deepSeek.answersRaw(200, "<html>");
        assertRefused(scan(ana), 502, "Nu am putut ajunge la DeepSeek.");
        deepSeek.hangsUp();
        assertRefused(scan(ana), 502, "Nu am putut ajunge la DeepSeek.");
        for (var empty : List.of("{}", "{\"choices\": []}")) {
            deepSeek.answersRaw(200, empty);
            assertRefused(scan(ana), 502, "DeepSeek a trimis un răspuns gol.");
        }
        deepSeek.answers("null");
        assertRefused(scan(ana), 502, "DeepSeek a trimis JSON gol.");
        for (var bad : List.of("Văd o pizza.", "{\"items\": 3}", "{\"items\": [")) {
            deepSeek.answers(bad);
            assertRefused(scan(ana), 502, "DeepSeek a trimis un JSON care nu se potrivește.");
        }
    }

    private static void assertRefused(Response response, int status, String detail) {
        assertThat(response.detail()).isEqualTo(detail);
        assertThat(response.status()).isEqualTo(status);
    }

    // The limits

    @Test
    void aRequestThatMakesNoSenseIsRefusedAndNotCounted() {
        var ana = newUser("Ana");
        var before = deepSeek.questions();
        assertRefused(ana.post("/api/ai/meals/scan", Map.of("imageDataUrl", "https://example.com/plate.jpg")), 400, "Poza trebuie să fie o imagine mai mică de 6 MB.");
        assertRefused(ana.post("/api/ai/meals/scan", Map.of("imageDataUrl", IMAGE + "A".repeat(8_000_000))), 400, "Poza trebuie să fie o imagine mai mică de 6 MB.");
        assertRefused(ana.post("/api/ai/meals/scan", Map.of()), 400, "Poza trebuie să fie o imagine mai mică de 6 MB.");
        assertRefused(enrich(ana, "Iaurt", Map.of(), "x"), 400, "Poza trebuie să fie o imagine mai mică de 6 MB.");
        assertRefused(enrich(ana, " ", null, null), 400, "Dă un nume sau o poză la etichetă.");
        assertRefused(generate(ana, " "), 400, "Scrie ce ai poftă, în maxim 500 de caractere.");
        assertRefused(generate(ana, "a".repeat(501)), 400, "Scrie ce ai poftă, în maxim 500 de caractere.");
        assertThat(deepSeek.questions()).isEqualTo(before);
        assertThat(used(ana)).isZero();
    }

    @Test
    void aDemoAccountHas5RequestsADay() {
        var demo = guest().speaking("en");
        demo.post("/api/auth/demo", null);
        deepSeek.answers(NOTHING_SEEN);
        for (var i = 0; i < 5; i++) {
            assertThat(scan(demo).status()).isEqualTo(200);
        }
        assertRefused(scan(demo), 429, "You've used today's 5 AI requests. You can use AI again tomorrow.");
        assertThat(used(demo)).isEqualTo(5);
    }

    @Test
    void parallelRequestsCannotPassTheDailyLimit() throws Exception {
        var ana = newUser("Ana");
        deepSeek.answers(NOTHING_SEEN);
        try (var threads = Executors.newFixedThreadPool(8)) {
            var answers = threads.invokeAll(Collections.nCopies(25, (Callable<Integer>) () -> scan(ana).status()));
            var statuses = answers.stream().map(f -> f.resultNow()).toList();
            assertThat(statuses).filteredOn(s -> s == 200).hasSize(20);
            assertThat(statuses).filteredOn(s -> s == 429).hasSize(5);
        }
    }

    @Test
    void everyoneTogetherHasALimitButAdminsDoNot() {
        var ana = newUser("Ana");
        var admin = login(ADMIN);
        var others = UUID.randomUUID();
        deepSeek.answers(NOTHING_SEEN);
        jdbc.sql("insert into ai_usage (user_id, day, count) values (?, ?, 300)").params(others, LocalDate.now(ZoneOffset.UTC)).update();
        try {
            assertRefused(scan(ana), 429, "AI-ul a ajuns la limita de azi pentru toată aplicația. Încearcă mâine.");
            assertThat(used(ana)).isZero();
            assertThat(scan(admin).status()).isEqualTo(200);
        } finally {
            jdbc.sql("delete from ai_usage where user_id = ?").param(others).update();
        }
    }

    @Test
    void refusesMoreThan30RequestsIn10MinutesFromOneAccount() {
        var ana = newUser("Ana");
        assertThat(Stream.generate(() -> generate(ana, "").status()).limit(30)).containsOnly(400);
        var refused = generate(ana, "");
        assertThat(refused.status()).isEqualTo(429);
        assertThat(refused.detail()).isEqualTo("Prea multe cereri. Încearcă din nou peste 10 min.");
        assertThat(generate(newUser("Dan"), "").status()).as("counted per account").isEqualTo(400);
    }

    @Test
    void theAiNeedsALogin() {
        assertThat(guest().get("/api/ai/status").status()).isEqualTo(401);
        assertThat(scan(guest()).status()).isEqualTo(401);
        assertThat(newUser("Ana").get("/api/ai/status").body().get("configured").asBoolean()).isTrue();
    }
}
