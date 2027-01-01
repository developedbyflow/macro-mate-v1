package com.macromate.accounts;

import static com.macromate.ApiClient.upsert;
import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiClient;
import com.macromate.ApiTest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class AccountTest extends ApiTest {
    private static final String NEW_PASSWORD = "parola-noua-2026";
    private static final String WRONG_PASSWORD = "nu-e-asta-2026";

    private int loginStatus(String email, String password) {
        return guest().post("/api/auth/login", new Credentials(email, password)).status();
    }

    private static int meStatus(ApiClient client) {
        return client.get("/api/auth/me").status();
    }

    private static String emailOf(ApiClient client) {
        return client.get("/api/auth/me").body().get("email").asString();
    }

    private static UUID idOf(ApiClient client) {
        return UUID.fromString(client.get("/api/auth/me").body().get("id").asString());
    }

    private ApiClient.Response reset(Map<String, String> link, String password) {
        return guest().post("/api/auth/reset-password", Map.of("email", link.get("email"), "token", link.get("token"), "password", password));
    }

    private static ApiClient.Response changePassword(ApiClient client, String current, String next) {
        return client.post("/api/auth/me/password", Map.of("currentPassword", current, "newPassword", next));
    }

    private static ApiClient.Response changeEmail(ApiClient client, String email, String password) {
        return client.post("/api/auth/me/email", Map.of("newEmail", email, "currentPassword", password));
    }

    private static ApiClient.Response deleteAccount(ApiClient client, String password) {
        return client.post("/api/auth/me/delete", Map.of("password", password));
    }

    private int count(String table, String column, UUID id) {
        return jdbc.sql("select count(*) from " + table + " where " + column + " = ?").param(id).query(Integer.class).single();
    }

    @Test
    void aForgottenPasswordIsResetFromTheEmailedLink() {
        var email = newAccount("Ana+acasa");
        var loggedIn = login(email);
        assertThat(guest().post("/api/auth/forgot-password", Map.of("email", " " + email.toUpperCase() + " ")).status()).isEqualTo(204);
        var link = outbox.paramsFor(email);
        assertThat(link).containsEntry("email", email);

        assertThat(reset(link, "scurta").status()).as("a refused password keeps the link").isEqualTo(400);
        assertThat(reset(link, NEW_PASSWORD).status()).isEqualTo(204);

        assertThat(loginStatus(email, NEW_PASSWORD)).isEqualTo(200);
        assertThat(loginStatus(email, PASSWORD)).isEqualTo(401);
        assertThat(meStatus(loggedIn)).as("whoever was in the account").isEqualTo(401);
        var again = reset(link, "inca-una-2026");
        assertThat(again.status()).isEqualTo(400);
        assertThat(again.detail()).isEqualTo("Linkul nu mai e valabil. Cere altul.");
    }

    @Test
    void aResetUnlocksALockedAccount() {
        var email = newAccount("Ana");
        for (var i = 0; i < 5; i++) {
            loginStatus(email, WRONG_PASSWORD);
        }
        assertThat(loginStatus(email, PASSWORD)).isEqualTo(429);

        guest().post("/api/auth/forgot-password", Map.of("email", email));
        assertThat(reset(outbox.paramsFor(email), NEW_PASSWORD).status()).isEqualTo(204);

        assertThat(loginStatus(email, NEW_PASSWORD)).isEqualTo(200);
    }

    @Test
    void anUnknownEmailGetsTheSameAnswerAndNoMail() {
        var email = newEmail("Nimeni");
        assertThat(guest().post("/api/auth/forgot-password", Map.of("email", email)).status()).isEqualTo(204);
        assertThat(outbox.to(email)).isEmpty();
    }

    @Test
    void changingThePasswordNeedsTheCurrentOneAndLogsOutTheOtherDevices() {
        var ana = newUser("Ana");
        var email = emailOf(ana);
        var phone = login(email);
        guest().post("/api/auth/forgot-password", Map.of("email", email));

        var wrong = changePassword(ana, WRONG_PASSWORD, NEW_PASSWORD);
        assertThat(wrong.status()).isEqualTo(400);
        assertThat(wrong.detail()).isEqualTo("Parola actuală nu e corectă.");
        assertThat(changePassword(ana, PASSWORD, "scurta").detail()).isEqualTo("Parola trebuie să aibă cel puțin 10 caractere.");
        assertThat(meStatus(phone)).isEqualTo(200);

        assertThat(changePassword(ana, PASSWORD, NEW_PASSWORD).status()).isEqualTo(204);

        assertThat(meStatus(ana)).isEqualTo(200);
        assertThat(meStatus(phone)).isEqualTo(401);
        assertThat(loginStatus(email, NEW_PASSWORD)).isEqualTo(200);
        assertThat(reset(outbox.paramsFor(email), "alta-parola-2026").status()).as("a link sent before").isEqualTo(400);
    }

    @Test
    void aNewEmailTakesEffectOnlyAfterTheLinkIsOpened() {
        var ana = newUser("Ana");
        var oldEmail = emailOf(ana);
        var email = newEmail("ana+noua");
        assertThat(changeEmail(ana, email, WRONG_PASSWORD).status()).isEqualTo(400);
        assertThat(changeEmail(ana, email, PASSWORD).status()).isEqualTo(202);
        assertThat(emailOf(ana)).isEqualTo(oldEmail);
        var link = outbox.paramsFor(email);
        assertThat(link).containsEntry("email", email);

        var otherAddress = Map.of("userId", link.get("userId"), "email", newEmail("altcineva"), "token", link.get("token"));
        assertThat(guest().post("/api/auth/confirm-email", otherAddress).status()).as("not the address asked for").isEqualTo(400);
        var confirmed = guest().post("/api/auth/confirm-email", link);

        assertThat(confirmed.status()).isEqualTo(200);
        assertThat(confirmed.body().get("email").asString()).isEqualTo(email);
        assertThat(emailOf(ana)).isEqualTo(email);
        assertThat(loginStatus(email, PASSWORD)).isEqualTo(200);
        assertThat(loginStatus(oldEmail, PASSWORD)).isEqualTo(401);
    }

    @Test
    void anEmailTakenMeanwhileIsRefused() {
        var ana = newUser("Ana");
        var email = newEmail("comun");
        changeEmail(ana, email, PASSWORD);
        guest().post("/api/auth/register", Map.of("email", email, "displayName", "Dan", "password", PASSWORD));
        var link = outbox.to(email).getFirst().text().split("token=")[1].split("\\s")[0];

        var response = guest().post("/api/auth/confirm-email", Map.of("userId", idOf(ana), "email", email, "token", link));

        assertThat(response.status()).isEqualTo(409);
        assertThat(emailOf(ana)).isNotEqualTo(email);
    }

    @Test
    void aWrongNewEmailSaysWhy() {
        var ana = newUser("Ana");
        assertThat(changeEmail(ana, emailOf(ana).toUpperCase(), PASSWORD).detail()).isEqualTo("Asta e deja adresa contului.");
        assertThat(changeEmail(ana, "fara-domeniu", PASSWORD).detail()).isEqualTo("Adresa de email nu e validă.");
        assertThat(changeEmail(ana, ADMIN, PASSWORD).status()).isEqualTo(409);
    }

    @Test
    void wrongPasswordsLockTheAccountWhenChangingTheEmailToo() {
        var ana = newUser("Ana");
        for (var i = 0; i < 4; i++) {
            assertThat(changeEmail(ana, newEmail("noua"), WRONG_PASSWORD).status()).isEqualTo(400);
        }
        assertThat(changeEmail(ana, newEmail("noua"), WRONG_PASSWORD).status()).isEqualTo(429);
        assertThat(changeEmail(ana, newEmail("noua"), PASSWORD).status()).isEqualTo(429);
    }

    @Test
    void theNameCanBeChangedButNotEmptied() {
        var ana = newUser("Ana");
        assertThat(ana.put("/api/auth/me/name", Map.of("displayName", "  Ana Maria ")).body().get("displayName").asString()).isEqualTo("Ana Maria");
        assertThat(ana.put("/api/auth/me/name", Map.of("displayName", " ")).status()).isEqualTo(400);
        assertThat(ana.get("/api/auth/me").body().get("displayName").asString()).isEqualTo("Ana Maria");
    }

    @Test
    void deletingAnAccountRemovesItsDataAndItsKitchen() {
        var ana = newUser("Ana");
        var email = emailOf(ana);
        var id = idOf(ana);
        var phone = login(email);
        var kitchen = UUID.fromString(ana.pull(0).get("kitchenId").asString());
        ana.push(
                upsert("foods", UUID.randomUUID(), Map.of("name", "Iaurt de șters", "category", "dairy", "kcal", 60)),
                upsert("recipes", UUID.randomUUID(), Map.of("name", "Supă")),
                upsert("weightEntries", UUID.randomUUID(), Map.of("date", "2026-10-01", "weightKg", 70)),
                upsert("measurements", UUID.randomUUID(), Map.of("date", "2026-10-01", "measure", "waist", "unit", "cm", "value", 80)));
        ana.post("/api/kitchen/invites", null);

        var wrong = deleteAccount(ana, WRONG_PASSWORD);
        assertThat(wrong.status()).isEqualTo(400);
        assertThat(wrong.detail()).isEqualTo("Parola actuală nu e corectă.");
        assertThat(deleteAccount(ana, PASSWORD).status()).isEqualTo(204);

        assertThat(loginStatus(email, PASSWORD)).isEqualTo(401);
        assertThat(meStatus(ana)).isEqualTo(401);
        assertThat(meStatus(phone)).isEqualTo(401);
        for (var table : List.of("foods", "recipes", "kitchen_invites")) {
            assertThat(count(table, "kitchen_id", kitchen)).as(table).isZero();
        }
        for (var table : List.of("weight_entries", "measurements", "user_profiles", "email_links")) {
            assertThat(count(table, "user_id", id)).as(table).isZero();
        }
        assertThat(count("kitchens", "id", kitchen)).isZero();
        assertThat(jdbc.sql("select count(*) from spring_session where principal_name = ?").param(id.toString()).query(Integer.class).single()).isZero();
    }

    @Test
    void theOthersKeepTheSharedKitchen() {
        var ana = newUser("Ana");
        var dan = newUser("Dan");
        var recipe = UUID.randomUUID();
        ana.push(upsert("recipes", recipe, Map.of("name", "Supă")));
        dan.push(upsert("recipes", UUID.randomUUID(), Map.of("name", "Ciorbă")));
        var dansKitchen = UUID.fromString(dan.pull(0).get("kitchenId").asString());
        var invite = ana.post("/api/kitchen/invites", null).body().get("token").asString();
        assertThat(dan.post("/api/invites/" + invite + "/accept", Map.of("bringMine", false)).status()).isEqualTo(200);

        assertThat(deleteAccount(ana, PASSWORD).status()).isEqualTo(204);

        assertThat(dan.pull(0).at("/recipes/0/id").asString()).isEqualTo(recipe.toString());
        assertThat(dan.get("/api/kitchen").body().get("ownerId").asString()).isEqualTo(idOf(dan).toString());

        assertThat(deleteAccount(dan, PASSWORD).status()).isEqualTo(204);
        assertThat(count("recipes", "id", recipe)).isZero();
        assertThat(count("recipes", "kitchen_id", dansKitchen)).as("the archive").isZero();
    }

    @Test
    void theLastAdminCannotDeleteTheAccount() {
        var response = deleteAccount(login(ADMIN), PASSWORD);
        assertThat(response.status()).isEqualTo(409);
        assertThat(meStatus(login(ADMIN))).isEqualTo(200);
    }

    @Test
    void theAccountNeedsALogin() {
        assertThat(guest().put("/api/auth/me/name", Map.of("displayName", "X")).status()).isEqualTo(401);
        assertThat(changePassword(guest(), PASSWORD, NEW_PASSWORD).status()).isEqualTo(401);
        assertThat(changeEmail(guest(), newEmail("x"), PASSWORD).status()).isEqualTo(401);
        assertThat(deleteAccount(guest(), PASSWORD).status()).isEqualTo(401);
    }
}
