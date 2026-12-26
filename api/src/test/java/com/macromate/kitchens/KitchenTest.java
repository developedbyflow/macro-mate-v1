package com.macromate.kitchens;

import static com.macromate.ApiClient.delete;
import static com.macromate.ApiClient.upsert;
import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiClient;
import com.macromate.ApiClient.Response;
import com.macromate.ApiTest;
import com.macromate.data.PantryIds;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import java.util.stream.IntStream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.JsonNode;

class KitchenTest extends ApiTest {

    private static UUID addRecipe(ApiClient client, String name) {
        var id = UUID.randomUUID();
        assertThat(client.push(upsert("recipes", id, Map.of("name", name)))).isEmpty();
        return id;
    }

    private static String invite(ApiClient client) {
        return ok(client.post("/api/kitchen/invites", null)).get("token").asString();
    }

    private static Response accept(ApiClient client, String token, boolean bringMine) {
        return client.post("/api/invites/" + token + "/accept", Map.of("bringMine", bringMine));
    }

    private static Response register(ApiClient client, String token, String email, String name, String password) {
        return client.post("/api/invites/" + token + "/register", Map.of("token", token, "email", email, "displayName", name, "password", password));
    }

    private static JsonNode ok(Response response) {
        assertThat(response.status()).as(response.body().toString()).isEqualTo(200);
        return response.body();
    }

    private static JsonNode kitchen(ApiClient client) {
        return ok(client.get("/api/kitchen"));
    }

    private static List<JsonNode> list(JsonNode rows) {
        return StreamSupport.stream(rows.spliterator(), false).toList();
    }

    private static List<String> all(JsonNode rows, String field) {
        return list(rows).stream().map(row -> row.get(field).asString()).toList();
    }

    private static UUID uuid(JsonNode node) {
        return UUID.fromString(node.asString());
    }

    private static UUID memberId(ApiClient client, String name) {
        return list(kitchen(client).get("members")).stream()
                .filter(m -> m.get("displayName").asString().equals(name))
                .map(m -> uuid(m.get("id")))
                .findFirst().orElseThrow();
    }

    @Test
    void aNewAccountOwnsAKitchenOfItsOwn() {
        var kitchen = kitchen(newUser("Ana"));

        assertThat(all(kitchen.get("members"), "displayName")).containsExactly("Ana");
        assertThat(kitchen.get("ownerId")).isEqualTo(kitchen.at("/members/0/id"));
        assertThat(kitchen.get("archive").isNull()).isTrue();
    }

    @Test
    void recipesStayInsideTheirKitchen() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var id = addRecipe(ana, "Supă");

        assertThat(all(dan.pull(0).get("recipes"), "id")).doesNotContain(id.toString());
        assertThat(dan.push(upsert("recipes", id, Map.of("name", "Supă furată")))).containsEntry(id, "not-owner");
    }

    @Test
    void joiningWithYesBringsYourRecipesAndPantry() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var food = uuid(ana.pull(0).at("/foods/0/id"));
        var anaRecipe = addRecipe(ana, "Omletă");
        var danRecipe = addRecipe(dan, "Ciorbă");
        dan.push(upsert("pantryItems", PantryIds.of(uuid(dan.pull(0).get("kitchenId")), food), Map.of("foodId", food)));
        dan.push(upsert("recipeTags", UUID.randomUUID(), Map.of("name", "de post")));
        var anasCursor = ana.pull(0).get("cursor").asLong();

        ok(accept(dan, invite(ana), true));

        assertThat(all(ana.pull(0).get("recipeTags"), "name")).containsExactlyInAnyOrder("rapid", "la pachet", "desert", "de post");
        var changed = ana.pull(anasCursor);
        assertThat(all(changed.get("recipes"), "id")).containsExactly(danRecipe.toString());
        assertThat(all(changed.get("pantryItems"), "foodId")).containsExactly(food.toString());
        assertThat(all(dan.pull(0).get("recipes"), "id")).contains(anaRecipe.toString(), danRecipe.toString());
        assertThat(dan.pull(0).get("kitchenId")).isEqualTo(changed.get("kitchenId"));
    }

    @Test
    void joiningWithNoArchivesYourThingsAndLeavingOffersThemBack() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        addRecipe(ana, "Omletă");
        var danRecipe = addRecipe(dan, "Ciorbă");

        var joined = ok(accept(dan, invite(ana), false));
        assertThat(joined.get("members")).hasSize(2);
        assertThat(joined.at("/archive/recipes").asInt()).isEqualTo(1);
        assertThat(all(dan.pull(0).get("recipes"), "name")).containsExactly("Omletă");

        assertThat(ok(dan.post("/api/kitchen/leave", null)).get("hasArchive").asBoolean()).isTrue();
        assertThat(all(dan.pull(0).get("recipes"), "name")).containsExactly("Omletă");
        assertThat(all(ana.pull(0).get("recipes"), "name")).containsExactly("Omletă");

        var restored = ok(dan.post("/api/kitchen/archive/restore", null));
        assertThat(restored.get("archive").isNull()).isTrue();
        assertThat(all(dan.pull(0).get("recipes"), "id")).contains(danRecipe.toString());
    }

    @Test
    void theOneWhoLeavesGetsCopiesThatPointAtEachOther() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        ok(accept(dan, invite(ana), true));
        var before = dan.pull(0);
        var me = uuid(before.at("/userProfiles/0/userId"));
        var general = uuid(before.at("/foods/0/id"));
        UUID food = UUID.randomUUID(), recipe = UUID.randomUUID(), variant = UUID.randomUUID(), plan = UUID.randomUUID(),
                day = UUID.randomUUID(), eaten = UUID.randomUUID(), orphan = UUID.randomUUID(), gone = UUID.randomUUID();
        assertThat(ana.push(
                upsert("foods", food, Map.of("name", "Iaurt", "category", "dairy", "kcal", 60)),
                upsert("recipes", recipe, Map.of("name", "Bol", "ingredientFoodIds", List.of(food, general),
                        "seasonings", List.of(Map.of("foodId", general, "forFoodId", food)))),
                upsert("recipes", gone, Map.of("name", "Ștearsă")),
                upsert("recipeVariants", orphan, Map.of("recipeId", gone, "name", "A ei")),
                upsert("recipeVariants", variant, Map.of("recipeId", recipe, "name", "500 kcal", "servings", 1, "ingredients",
                        List.of(Map.of("foodId", food, "grams", 150), Map.of("foodId", general, "grams", 20, "forFoodId", food)))),
                upsert("mealPlans", plan, Map.of("name", "Luni", "meals", List.of(Map.of("id", UUID.randomUUID(), "label", "Prânz", "items", List.of(
                        Map.of("id", UUID.randomUUID(), "kind", "variant", "variantId", variant, "servings", 1),
                        Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", food, "grams", 100)))))),
                upsert("savedMeals", UUID.randomUUID(), Map.of("name", "Prânz rapid", "items", List.of(
                        Map.of("id", UUID.randomUUID(), "kind", "variant", "variantId", variant, "servings", 1),
                        Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", food, "grams", 100)))),
                upsert("shoppingLists", UUID.randomUUID(), Map.of("name", "Săptămâna", "plans", List.of(Map.of("mealPlanId", plan, "days", 5)))),
                upsert("pantryItems", PantryIds.of(uuid(before.get("kitchenId")), food), Map.of("foodId", food)))).isEmpty();
        ana.push(delete("recipes", gone));
        assertThat(dan.push(
                upsert("dayPlans", day, Map.of("date", "2026-12-23", "mealPlanId", plan)),
                upsert("journalEntries", eaten, Map.of("date", "2026-12-23", "mealLabel", "Prânz", "kind", "variant", "variantId", variant, "servings", 1, "name", "Bol", "kcal", 100)),
                upsert("userProfiles", me, Map.of("likedFoodIds", List.of(food, general), "excludedFoodIds", List.of(food),
                        "favoriteRecipeIds", List.of(recipe), "excludedRecipeIds", List.of(recipe))))).isEmpty();
        var anasView = ana.pull(0);

        ok(dan.post("/api/kitchen/leave", null));

        var mine = dan.pull(0);
        var foodCopy = list(mine.get("foods")).stream().filter(f -> !f.get("kitchenId").isNull()).findFirst().orElseThrow();
        var recipeCopy = mine.at("/recipes/0");
        var variantCopy = mine.at("/recipeVariants/0");
        var planCopy = mine.at("/mealPlans/0");
        assertThat(List.of(mine.get("recipes").size(), mine.get("recipeVariants").size(), mine.get("mealPlans").size(), mine.get("shoppingLists").size())).containsOnly(1);
        assertThat(uuid(foodCopy.get("id"))).isNotEqualTo(food);
        assertThat(foodCopy.get("kitchenId")).isEqualTo(mine.get("kitchenId"));
        assertThat(uuid(recipeCopy.get("id"))).isNotEqualTo(recipe);
        assertThat(recipeCopy.at("/ingredientFoodIds/0")).isEqualTo(foodCopy.get("id"));
        assertThat(uuid(recipeCopy.at("/ingredientFoodIds/1"))).isEqualTo(general);
        assertThat(uuid(recipeCopy.at("/seasonings/0/foodId"))).isEqualTo(general);
        assertThat(recipeCopy.at("/seasonings/0/forFoodId")).isEqualTo(foodCopy.get("id"));
        assertThat(variantCopy.get("recipeId")).isEqualTo(recipeCopy.get("id"));
        assertThat(variantCopy.at("/ingredients/0/foodId")).isEqualTo(foodCopy.get("id"));
        assertThat(uuid(variantCopy.at("/ingredients/1/foodId"))).isEqualTo(general);
        assertThat(variantCopy.at("/ingredients/0/forFoodId").isNull()).isTrue();
        assertThat(variantCopy.at("/ingredients/1/forFoodId")).isEqualTo(foodCopy.get("id"));
        assertThat(planCopy.at("/meals/0/items/0/variantId")).isEqualTo(variantCopy.get("id"));
        assertThat(planCopy.at("/meals/0/items/1/foodId")).isEqualTo(foodCopy.get("id"));
        assertThat(mine.at("/savedMeals/0/items/0/variantId")).isEqualTo(variantCopy.get("id"));
        assertThat(mine.at("/savedMeals/0/items/1/foodId")).isEqualTo(foodCopy.get("id"));
        assertThat(mine.at("/shoppingLists/0/plans/0/mealPlanId")).isEqualTo(planCopy.get("id"));
        assertThat(mine.at("/pantryItems/0/foodId")).isEqualTo(foodCopy.get("id"));
        assertThat(uuid(mine.at("/pantryItems/0/id"))).isEqualTo(PantryIds.of(uuid(mine.get("kitchenId")), uuid(foodCopy.get("id"))));
        assertThat(mine.at("/dayPlans/0/mealPlanId")).isEqualTo(planCopy.get("id"));
        assertThat(mine.at("/journalEntries/0/variantId")).isEqualTo(variantCopy.get("id"));
        assertThat(all(mine.get("recipeTags"), "name")).containsExactlyInAnyOrder("rapid", "la pachet", "desert");
        assertThat(all(mine.get("recipeTags"), "id")).doesNotContainAnyElementsOf(all(anasView.get("recipeTags"), "id"));
        var profile = mine.at("/userProfiles/0");
        assertThat(profile.at("/likedFoodIds/0")).isEqualTo(foodCopy.get("id"));
        assertThat(uuid(profile.at("/likedFoodIds/1"))).isEqualTo(general);
        assertThat(profile.at("/excludedFoodIds/0")).isEqualTo(foodCopy.get("id"));
        assertThat(profile.at("/favoriteRecipeIds/0")).isEqualTo(recipeCopy.get("id"));
        assertThat(profile.at("/excludedRecipeIds/0")).isEqualTo(recipeCopy.get("id"));

        var anasViewAfter = ana.pull(0);
        for (var table : List.of("foods", "recipes", "recipeVariants", "mealPlans", "savedMeals", "shoppingLists", "pantryItems", "recipeTags")) {
            assertThat(list(anasViewAfter.get(table))).as(table).containsExactlyInAnyOrderElementsOf(list(anasView.get(table)));
        }
    }

    @Test
    void theInviterLeavingGetsACopyAndNoArchive() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var original = addRecipe(ana, "Omletă");
        ok(accept(dan, invite(ana), true));

        assertThat(ok(ana.post("/api/kitchen/leave", null)).get("hasArchive").asBoolean()).isFalse();

        assertThat(all(dan.pull(0).get("recipes"), "id")).containsExactly(original.toString());
        var copy = ana.pull(0).at("/recipes/0");
        assertThat(copy.get("name").asString()).isEqualTo("Omletă");
        assertThat(uuid(copy.get("id"))).isNotEqualTo(original);
    }

    @Test
    void aMemberOfASharedKitchenMustLeaveBeforeJoiningAnother() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        ok(accept(dan, invite(ana), true));

        var other = accept(dan, invite(newUser("Ion")), true);
        assertThat(other.status()).isEqualTo(409);
        assertThat(other.detail()).startsWith("Ești într-o bucătărie cu alți membri.");
        assertThat(accept(dan, invite(ana), true).detail()).isEqualTo("Ești deja în bucătăria asta.");
    }

    @Test
    void youCannotLeaveWhenAlone() {
        assertThat(newUser("Ana").post("/api/kitchen/leave", null).status()).isEqualTo(409);
    }

    @Test
    void anInviteWorksOnceAndCanCreateAnAccount() {
        var ana = newUser("Ana");
        var token = invite(ana);
        var guest = guest();
        assertThat(ok(guest.get("/api/invites/" + token)).at("/members/0").asString()).isEqualTo("Ana");

        var me = ok(register(guest, token, " " + newEmail("Maria") + " ", " Maria ", PASSWORD));

        assertThat(me.get("displayName").asString()).isEqualTo("Maria");
        assertThat(guest.pull(0).get("kitchenId")).isEqualTo(ana.pull(0).get("kitchenId"));
        assertThat(guest.pull(0).get("userProfiles")).hasSize(1);
        login(me.get("email").asString());
        assertThat(guest().get("/api/invites/" + token).status()).isEqualTo(410);
        assertThat(accept(newUser("Dan"), token, true).status()).isEqualTo(410);
    }

    @Test
    void oneLinkLetsInOnlyOneOfSeveralPeopleAtOnce() throws Exception {
        var ana = newUser("Ana");
        var token = invite(ana);
        try (var people = Executors.newFixedThreadPool(5)) {
            var answers = people.invokeAll(IntStream.range(0, 5)
                    .<Callable<Integer>>mapToObj(_ -> () -> register(guest(), token, newEmail("Maria"), "Maria", PASSWORD).status())
                    .toList());
            var statuses = new ArrayList<Integer>();
            for (var answer : answers) {
                statuses.add(answer.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(200, 410, 410, 410, 410);
        }
        assertThat(kitchen(ana).get("members")).hasSize(2);
    }

    @Test
    void anInviteExpiresAfterSevenDays() {
        var token = invite(newUser("Ana"));
        jdbc.sql("update kitchen_invites set expires_at = expires_at - interval '7 days' where token = ?").param(token).update();

        var response = guest().get("/api/invites/" + token);
        assertThat(response.status()).isEqualTo(410);
        assertThat(response.detail()).isEqualTo("Invitația nu mai e valabilă. Cere un link nou.");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "en|maria@macromate.local|Maria|scurta|400|The password must have at least 10 characters.",
        "ro|maria@macromate.local|Maria|scurta|400|Parola trebuie să aibă cel puțin 10 caractere.",
        "ro|maria|Maria|macromate-dev-2026|400|Adresa de email nu e validă.",
        "ro|maria@macromate.local|' '|macromate-dev-2026|400|Scrie un nume de cel mult 60 de caractere.",
        "ro|FLORIN@macromate.local|Maria|macromate-dev-2026|409|Există deja un cont cu adresa asta. Intră în cont și deschide din nou linkul."})
    void aWrongRegistrationSaysWhyAndKeepsTheLink(String language, String email, String name, String password, int status, String detail) {
        var token = invite(newUser("Ana"));

        var response = register(guest().speaking(language), token, email, name, password);

        assertThat(response.status()).isEqualTo(status);
        assertThat(response.detail()).isEqualTo(detail);
        assertThat(guest().get("/api/invites/" + token).status()).isEqualTo(200);
    }

    @Test
    void onlyTheOwnerCanRemoveAMember() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        ok(accept(bob, invite(ana), false));
        var anaId = memberId(bob, "Ana");
        var bobId = memberId(bob, "Bob");

        assertThat(bob.post("/api/kitchen/members/" + anaId + "/remove", null).status()).isEqualTo(403);
        assertThat(ana.post("/api/kitchen/members/" + anaId + "/remove", null).status()).isEqualTo(400);
        assertThat(ana.post("/api/kitchen/members/" + UUID.randomUUID() + "/remove", null).status()).isEqualTo(404);
        assertThat(kitchen(ana).get("members")).hasSize(2);

        assertThat(ok(ana.post("/api/kitchen/members/" + bobId + "/remove", null)).get("members")).hasSize(1);
        assertThat(uuid(kitchen(bob).get("ownerId"))).isEqualTo(bobId);
    }

    private static Response setCanEdit(ApiClient owner, UUID memberId, boolean canEdit) {
        return owner.put("/api/kitchen/members/" + memberId + "/role", Map.of("canEdit", canEdit));
    }

    @Test
    void aReaderSeesTheKitchenButChangesOnlyTheirOwnThings() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        ok(accept(bob, invite(ana), true));
        var general = uuid(bob.pull(0).at("/foods/0/id"));
        UUID food = UUID.randomUUID(), recipe = addRecipe(ana, "Omletă"), day = UUID.randomUUID();
        assertThat(ana.push(upsert("foods", food, Map.of("name", "Iaurt", "category", "dairy", "kcal", 60)))).isEmpty();

        var members = ok(setCanEdit(ana, memberId(ana, "Bob"), false)).get("members");

        assertThat(list(members).stream().map(m -> m.get("displayName").asString() + " " + m.get("canEdit").asBoolean())).containsExactly("Ana true", "Bob false");
        var before = bob.pull(0);
        assertThat(before.get("canEditKitchen").asBoolean()).isFalse();
        assertThat(ana.pull(0).get("canEditKitchen").asBoolean()).isTrue();
        assertThat(all(before.get("recipes"), "name")).containsExactly("Omletă");

        var pantry = PantryIds.of(uuid(before.get("kitchenId")), general);
        var changes = List.of(
                upsert("recipes", recipe, Map.of("name", "Schimbată")),
                delete("foods", food),
                upsert("foods", UUID.randomUUID(), Map.of("name", "Unt", "category", "dairy", "kcal", 700)),
                upsert("recipes", UUID.randomUUID(), Map.of("name", "Nouă")),
                upsert("recipeVariants", UUID.randomUUID(), Map.of("recipeId", recipe, "name", "400 kcal")),
                upsert("mealPlans", UUID.randomUUID(), Map.of("name", "Luni")),
                upsert("savedMeals", UUID.randomUUID(), Map.of("name", "Prânz rapid")),
                upsert("shoppingLists", UUID.randomUUID(), Map.of("name", "Săptămâna")),
                upsert("pantryItems", pantry, Map.of("foodId", general)));
        var refused = bob.push(changes.toArray());
        assertThat(refused).hasSize(changes.size());
        assertThat(refused.values()).containsOnly("read-only");
        assertThat(bob.push(upsert("dayPlans", day, Map.of("date", "2026-12-23")))).isEmpty();
        assertThat(all(ana.pull(0).get("recipes"), "name")).containsExactly("Omletă");

        ok(setCanEdit(ana, memberId(ana, "Bob"), true));
        assertThat(bob.push(upsert("recipes", recipe, Map.of("name", "Schimbată")))).isEmpty();
    }

    @Test
    void aReadersInviteLetsThemInAsAReader() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        addRecipe(bob, "Ciorbă");
        Supplier<String> readersLink = () -> ok(ana.post("/api/kitchen/invites", Map.of("canEdit", false))).get("token").asString();
        var link = readersLink.get();
        assertThat(ok(guest().get("/api/invites/" + link)).get("canEdit").asBoolean()).isFalse();

        var joined = ok(accept(bob, link, true));
        ok(register(guest(), readersLink.get(), newEmail("Maria"), "Maria", PASSWORD));

        assertThat(joined.at("/archive/recipes").asInt()).isEqualTo(1);
        assertThat(ana.pull(0).get("recipes")).isEmpty();
        assertThat(list(kitchen(ana).get("members")).stream().map(m -> m.get("displayName").asString() + " " + m.get("canEdit").asBoolean()))
                .containsExactly("Ana true", "Bob false", "Maria false");
    }

    @Test
    void aSavedMealAloneIsKeptInTheArchive() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        var food = uuid(bob.pull(0).at("/foods/0/id"));
        assertThat(bob.push(upsert("savedMeals", UUID.randomUUID(), Map.of("name", "Prânz rapid", "items",
                List.of(Map.of("id", UUID.randomUUID(), "kind", "food", "foodId", food, "grams", 100)))))).isEmpty();

        assertThat(ok(accept(bob, invite(ana), false)).at("/archive/savedMeals").asInt()).isEqualTo(1);
        ok(bob.post("/api/kitchen/archive/restore", null));

        assertThat(all(ana.pull(0).get("savedMeals"), "name")).containsExactly("Prânz rapid");
    }

    @Test
    void onlyTheOwnerDecidesWhoCanEdit() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        ok(accept(bob, invite(ana), true));
        UUID anaId = memberId(ana, "Ana"), bobId = memberId(ana, "Bob");

        assertThat(setCanEdit(bob, anaId, false).status()).isEqualTo(403);
        assertThat(setCanEdit(bob, bobId, false).status()).isEqualTo(400);
        assertThat(setCanEdit(ana, anaId, false).status()).isEqualTo(400);
        assertThat(setCanEdit(newUser("Ion"), bobId, false).status()).isEqualTo(404);
        assertThat(setCanEdit(guest(), bobId, false).status()).isEqualTo(401);
        assertThat(list(kitchen(ana).get("members"))).allMatch(m -> m.get("canEdit").asBoolean());
    }

    @Test
    void aReaderCannotInviteNorBringTheirArchiveIn() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        addRecipe(bob, "Ciorbă");
        ok(accept(bob, invite(ana), false));
        var bobsLink = invite(bob);
        ok(setCanEdit(ana, memberId(ana, "Bob"), false));

        assertThat(bob.post("/api/kitchen/invites", null).status()).isEqualTo(403);
        assertThat(bob.post("/api/kitchen/archive/restore", null).detail()).isEqualTo("Ești cititor în bucătăria asta: o vezi, dar nu o poți modifica.");
        assertThat(guest().get("/api/invites/" + bobsLink).status()).isEqualTo(410);
        assertThat(ana.pull(0).get("recipes")).isEmpty();

        ok(bob.post("/api/kitchen/leave", null));
        assertThat(bob.pull(0).get("canEditKitchen").asBoolean()).isTrue();
        ok(bob.post("/api/kitchen/archive/restore", null));
        assertThat(all(bob.pull(0).get("recipes"), "name")).containsExactly("Ciorbă");
    }

    @Test
    void aRemovedMemberCannotComeBackWithTheirOwnLink() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        ok(accept(bob, invite(ana), false));
        var bobsLink = invite(bob);

        ok(ana.post("/api/kitchen/members/" + memberId(ana, "Bob") + "/remove", null));

        assertThat(accept(bob, bobsLink, false).status()).isEqualTo(410);
    }

    @Test
    void anEditorInheritsTheKitchenBeforeAReader() {
        var ana = newUser("Ana");
        var others = List.of(newUser("Bob"), newUser("Cora"), newUser("Dan"));
        for (var other : others) {
            ok(accept(other, invite(ana), false));
        }
        UUID bob = memberId(ana, "Bob"), cora = memberId(ana, "Cora"), dan = memberId(ana, "Dan");
        ok(setCanEdit(ana, bob, false));
        ok(setCanEdit(ana, dan, false));

        ok(ana.post("/api/kitchen/leave", null));
        assertThat(uuid(kitchen(others.get(1)).get("ownerId"))).isEqualTo(cora);

        ok(others.get(1).post("/api/kitchen/leave", null));
        var left = kitchen(others.get(0));
        assertThat(uuid(left.get("ownerId"))).isIn(bob, dan);
        assertThat(list(left.get("members")).stream().filter(m -> m.get("canEdit").asBoolean()).map(m -> m.get("id"))).containsExactly(left.get("ownerId"));
    }

    @Test
    void whenTheOwnerLeavesARemainingMemberBecomesTheOwner() {
        var ana = newUser("Ana");
        var bob = newUser("Bob");
        ok(accept(bob, invite(ana), false));
        var bobId = memberId(bob, "Bob");

        ok(ana.post("/api/kitchen/leave", null));

        assertThat(uuid(kitchen(bob).get("ownerId"))).isEqualTo(bobId);
    }

    @Test
    void theKitchenNeedsALogin() {
        assertThat(guest().get("/api/kitchen").status()).isEqualTo(401);
        assertThat(guest().post("/api/kitchen/invites", null).status()).isEqualTo(401);
        assertThat(accept(guest(), invite(newUser("Ana")), true).status()).isEqualTo(401);
    }
}
