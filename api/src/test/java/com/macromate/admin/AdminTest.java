package com.macromate.admin;

import static com.macromate.ApiClient.delete;
import static com.macromate.ApiClient.upsert;
import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiClient;
import com.macromate.ApiTest;
import com.macromate.auth.AdminRole;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class AdminTest extends ApiTest {
    @Autowired
    private AdminRole admins;

    private static UUID idOf(ApiClient client) {
        return UUID.fromString(client.get("/api/auth/me").body().get("id").asString());
    }

    private static int setAdmin(ApiClient client, UUID userId, boolean admin) {
        return client.put("/api/admin/users/" + userId + "/role", Map.of("admin", admin)).status();
    }

    private static UUID addFood(ApiClient client, String name, String barcode) {
        var id = UUID.randomUUID();
        assertThat(client.push(upsert("foods", id, Map.of("name", name, "category", "dairy", "kcal", 60, "estimatedFields", List.of("fatG"), "barcode", barcode)))).isEmpty();
        return id;
    }

    private static List<JsonNode> demandFor(ApiClient admin, String name) {
        return admin.get("/api/admin/food-demand").body().valueStream()
                .filter(row -> FoodDemands.normalize(row.get("name").asString()).equals(FoodDemands.normalize(name))).toList();
    }

    private static List<JsonNode> baseFoods(ApiClient client, String name) {
        return client.pull(0).get("foods").valueStream()
                .filter(food -> food.get("kitchenId").isNull() && food.get("name").asString().equals(name)).toList();
    }

    // Who is an admin

    @Test
    void onlyAdminsGetIn() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        for (var path : List.of("users", "food-demand", "reports")) {
            assertThat(guest().get("/api/admin/" + path).status()).isEqualTo(401);
            assertThat(ana.get("/api/admin/" + path).status()).isEqualTo(403);
        }
        assertThat(setAdmin(ana, idOf(ana), true)).isEqualTo(403);
        assertThat(ana.get("/api/admin/food-demand/" + id).status()).isEqualTo(403);
        assertThat(ana.post("/api/admin/reports/" + id + "/resolve", null).status()).isEqualTo(403);
    }

    @Test
    void theRoleWorksAtOnceAndStopsAtOnce() {
        var admin = login(ADMIN);
        var ana = newUser("Ana");

        assertThat(setAdmin(admin, idOf(ana), true)).isEqualTo(200);
        assertThat(setAdmin(admin, idOf(ana), true)).as("again").isEqualTo(200);
        assertThat(ana.get("/api/admin/users").status()).isEqualTo(200);
        assertThat(ana.get("/api/auth/me").body().get("isAdmin").asBoolean()).isTrue();

        assertThat(setAdmin(admin, idOf(ana), false)).isEqualTo(200);
        assertThat(ana.get("/api/admin/users").status()).isEqualTo(403);
    }

    @Test
    void listsTheAccountsButNotTheDemoOnes() {
        var admin = login(ADMIN);
        var anaId = idOf(newUser("Ana"));
        var demo = guest();
        demo.post("/api/auth/demo", null);

        var users = admin.get("/api/admin/users").body().valueStream().toList();

        assertThat(users).filteredOn(u -> u.get("isAdmin").asBoolean()).extracting(u -> u.get("email").asString()).containsExactly(ADMIN);
        assertThat(users).extracting(u -> u.get("id").asString()).contains(anaId.toString()).doesNotContain(idOf(demo).toString());
        assertThat(setAdmin(admin, idOf(demo), true)).isEqualTo(404);
        assertThat(setAdmin(admin, UUID.randomUUID(), true)).isEqualTo(404);
    }

    @Test
    void theLastAdminKeepsTheRole() {
        var admin = login(ADMIN);
        var refused = admin.put("/api/admin/users/" + idOf(admin) + "/role", Map.of("admin", false));
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.detail()).isEqualTo("Ești singurul admin. Dă întâi rolul de admin altcuiva.");
        assertThat(admin.get("/api/admin/users").status()).isEqualTo(200);
    }

    @Test
    void twoAdminsRemovingEachOtherLeaveOne() throws Exception {
        var florin = login(ADMIN);
        var florinId = idOf(florin);
        try (var threads = Executors.newFixedThreadPool(2)) {
            for (var i = 0; i < 10; i++) {
                var ana = newUser("Ana");
                var anaId = idOf(ana);
                admins.give(anaId);
                threads.invokeAll(List.<Callable<Integer>>of(() -> setAdmin(florin, anaId, false), () -> setAdmin(ana, florinId, false)));
                assertThat(jdbc.sql("select count(*) from user_roles").query(Integer.class).single()).isEqualTo(1);
                admins.give(florinId);
                jdbc.sql("delete from user_roles where user_id = ?").param(anaId).update();
            }
        }
    }

    // Foods the base is missing

    @Test
    void aFoodSeveralKitchensAddedCanGoIntoTheBase() {
        var admin = login(ADMIN);
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var name = "Brânză " + UUID.randomUUID();
        var anaFood = addFood(ana, name, "");
        addFood(dan, " " + name.toUpperCase().replace("Â", "A") + "  ", "");

        assertThat(demandFor(admin, name)).singleElement().satisfies(row -> {
            assertThat(row.get("kitchens").asInt()).isEqualTo(2);
            assertThat(row.get("inBase").asBoolean()).isFalse();
        });

        var toCheck = admin.get("/api/admin/food-demand/" + anaFood).body();
        assertThat(toCheck.get("kcal").asInt()).isEqualTo(60);
        assertThat(toCheck.at("/estimatedFields/0").asString()).as("the admin sees what is a guess").isEqualTo("fatG");
        assertThat(baseFoods(dan, name)).as("looking adds nothing").isEmpty();

        assertThat(admin.push(upsert("foods", UUID.randomUUID(), Map.of("name", name, "category", "dairy", "kcal", 65)))).isEmpty();

        assertThat(baseFoods(dan, name)).singleElement().satisfies(food -> assertThat(food.get("kcal").asInt()).isEqualTo(65));
        assertThat(admin.get("/api/admin/food-demand/" + anaFood).status()).as("already in the base").isEqualTo(404);
        assertThat(ana.pull(0).get("foods").valueStream().map(f -> f.get("id").asString())).as("Ana keeps hers").contains(anaFood.toString());
        assertThat(demandFor(admin, name)).singleElement().satisfies(row -> assertThat(row.get("inBase").asBoolean()).isTrue());
    }

    @Test
    void aProposedFoodWaitsForAnAnswer() {
        var admin = login(ADMIN);
        var ana = newUser("Ana");
        var name = "Zacuscă " + UUID.randomUUID();
        var food = addFood(ana, name, "");
        assertThat(demandFor(admin, name)).singleElement().satisfies(row -> assertThat(row.get("proposed").asBoolean()).isFalse());

        assertThat(newUser("Dan").post("/api/foods/" + food + "/proposal", null).status()).as("not Dan's food").isEqualTo(404);
        assertThat(guest().post("/api/foods/" + food + "/proposal", null).status()).isEqualTo(401);
        assertThat(ana.post("/api/foods/" + food + "/proposal", null).status()).isEqualTo(204);
        assertThat(demandFor(admin, name)).singleElement().satisfies(row -> assertThat(row.get("proposed").asBoolean()).isTrue());
        assertThat(proposalOf(ana, food)).isEqualTo("proposed");

        assertThat(ana.post("/api/admin/food-demand/" + food + "/reject", null).status()).isEqualTo(403);
        assertThat(admin.post("/api/admin/food-demand/" + food + "/reject", null).status()).isEqualTo(204);
        assertThat(proposalOf(ana, food)).isEqualTo("rejected");

        ana.post("/api/foods/" + food + "/proposal", null);
        ana.push(upsert("foods", food, Map.of("name", name, "category", "dairy", "kcal", 70, "proposal", "proposed")));
        assertThat(proposalOf(ana, food)).as("neither asking again nor a sync changes the answer").isEqualTo("rejected");
        assertThat(demandFor(admin, name)).singleElement().satisfies(row -> assertThat(row.get("proposed").asBoolean()).isFalse());
    }

    private static String proposalOf(ApiClient client, UUID foodId) {
        return client.pull(0).get("foods").valueStream().filter(f -> f.get("id").asString().equals(foodId.toString())).findFirst().orElseThrow().get("proposal").asString();
    }

    @Test
    void foodsWithTheSameBarcodeCountAsOne() {
        var admin = login(ADMIN);
        var barcode = String.valueOf(System.nanoTime());
        addFood(newUser("Ana"), "Iaurt " + barcode, barcode);
        addFood(newUser("Dan"), "Yogurt " + barcode, barcode);
        assertThat(demandFor(admin, "Iaurt " + barcode)).isEmpty();
        assertThat(demandFor(admin, "Yogurt " + barcode)).singleElement().satisfies(row -> assertThat(row.get("kitchens").asInt()).isEqualTo(2));
    }

    @Test
    void deletedFoodsAndThoseOfDemoAccountsAreNotAskedFor() {
        var admin = login(ADMIN);
        var ana = newUser("Ana");
        var name = "Kefir " + UUID.randomUUID();
        var deleted = addFood(ana, name, "");
        ana.push(delete("foods", deleted));
        var demo = guest();
        demo.post("/api/auth/demo", null);
        addFood(demo, name, "");

        assertThat(demandFor(admin, name)).isEmpty();
        assertThat(admin.get("/api/admin/food-demand/" + deleted).status()).isEqualTo(404);
    }

    @ParameterizedTest
    @CsvSource({"'  Brânză\u00a0 TELEMEA ', branza telemea", "'Crème\tfraîche', creme fraiche", "ȘUNCĂ, sunca"})
    void namesAreComparedWithoutAccentsCapitalsOrExtraSpaces(String name, String same) {
        assertThat(FoodDemands.normalize(name)).isEqualTo(same);
    }

    // Reports

    @Test
    void aWrongValueInTheBaseReachesTheAdmin() {
        var admin = login(ADMIN);
        var ana = newUser("Ana");
        var food = ana.pull(0).get("foods").valueStream().filter(f -> f.get("kitchenId").isNull()).findFirst().orElseThrow();
        var reports = "/api/foods/" + food.get("id").asString() + "/reports";
        var message = "Proteina e prea mare " + UUID.randomUUID();

        assertThat(ana.post(reports, Map.of("message", "  " + message + " ")).status()).isEqualTo(204);

        var report = admin.get("/api/admin/reports").body().valueStream().filter(r -> r.get("message").asString().equals(message)).findFirst().orElseThrow();
        assertThat(report.get("foodName").asString()).isEqualTo(food.get("name").asString());
        assertThat(report.get("reporterName").asString()).isEqualTo("Ana");
        assertThat(report.get("createdAt").asString()).endsWith("+00:00");

        var resolve = "/api/admin/reports/" + report.get("id").asString() + "/resolve";
        assertThat(admin.post(resolve, null).status()).isEqualTo(204);
        assertThat(admin.post(resolve, null).status()).as("already done").isEqualTo(404);
        assertThat(admin.get("/api/admin/reports").body().valueStream().map(r -> r.get("message").asString())).doesNotContain(message);
    }

    @Test
    void aReportNeedsAFewWordsAndAFoodOfTheBase() {
        var ana = newUser("Ana");
        var own = "/api/foods/" + addFood(ana, "Brânza mea", "") + "/reports";
        assertThat(ana.post(own, Map.of("message", "greșit")).status()).isEqualTo(404);
        for (var message : List.of(" x ", "a".repeat(501))) {
            assertThat(ana.post(own, Map.of("message", message)).status()).isEqualTo(400);
        }
        assertThat(ana.post(own, Map.of()).detail()).isEqualTo("Scrie ce e greșit, între 3 și 500 de caractere.");
        assertThat(guest().post(own, Map.of("message", "greșit")).status()).isEqualTo(401);
    }
}
