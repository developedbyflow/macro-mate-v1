package com.macromate.accounts;

import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiClient;
import com.macromate.ApiTest;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SignupTest extends ApiTest {

    private static ApiClient.Response register(ApiClient guest, String email, String name, String password) {
        return guest.post("/api/auth/register", Map.of("email", email, "displayName", name, "password", password));
    }

    private ApiClient.Response confirm(ApiClient guest, String email) {
        return guest.post("/api/auth/confirm-account", outbox.paramsFor(email));
    }

    private int loginStatus(String email, String password) {
        return guest().post("/api/auth/login", new Credentials(email, password)).status();
    }

    @Test
    void aNewAccountWorksOnlyAfterTheEmailedLinkIsOpened() {
        var email = newEmail("Ioana");
        var guest = guest();
        assertThat(register(guest, " " + email + " ", " Ioana ", PASSWORD).status()).isEqualTo(202);
        assertThat(guest.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(loginStatus(email, PASSWORD)).isEqualTo(403);
        assertThat(loginStatus(email, "parola-gresita-123")).isEqualTo(401);
        assertThat(outbox.linkFor(email).toString()).startsWith("http://localhost:5173/confirm-account?userId=");
        assertThat(outbox.to(email).getLast().text()).startsWith("Salut, Ioana!");

        var me = confirm(guest, email);

        assertThat(me.status()).isEqualTo(200);
        assertThat(me.body().get("email").asString()).isEqualTo(email);
        assertThat(me.body().get("isAdmin").asBoolean()).isFalse();
        assertThat(guest.pull(0).get("userProfiles")).hasSize(1);
        assertThat(loginStatus(email, PASSWORD)).isEqualTo(200);
        assertThat(confirm(guest(), email).status()).as("the link again").isEqualTo(400);
        assertThat(register(guest(), email, "Ioana", PASSWORD).status()).isEqualTo(409);
    }

    @Test
    void theEmailIsInTheLanguageOfTheRequest() {
        var email = newEmail("Ioana");
        register(guest().speaking("en"), email, "Ioana", PASSWORD);
        assertThat(outbox.to(email).getLast().subject()).isEqualTo("Confirm your MacroMate account");
    }

    @Test
    void aConfirmationWithoutAValidTokenNeverLogsAnyoneIn() {
        var victim = newUser("Ana").get("/api/auth/me").body().get("id").asString();
        var attacker = guest();
        var ownLink = newEmail("Ion");
        register(attacker, ownLink, "Ion", PASSWORD);

        for (var token : new String[] {"AA", "", outbox.paramsFor(ownLink).get("token")}) {
            assertThat(attacker.post("/api/auth/confirm-account", Map.of("userId", victim, "token", token)).status()).isEqualTo(400);
        }
        assertThat(attacker.post("/api/auth/confirm-account", Map.of()).status()).isEqualTo(400);
        assertThat(attacker.get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void anExpiredLinkIsRefusedAndAnotherCanBeAsked() {
        var email = newEmail("Ioana");
        register(guest(), email, "Ioana", PASSWORD);
        jdbc.sql("update email_links set expires_at = expires_at - interval '2 hours' where user_id = (select id from users where email = ?)").param(email).update();
        var refused = confirm(guest(), email);
        assertThat(refused.status()).isEqualTo(400);
        assertThat(refused.detail()).isEqualTo("Linkul nu mai e valabil. Cere altul.");

        assertThat(guest().post("/api/auth/resend-confirmation", Map.of("email", email)).status()).isEqualTo(204);

        assertThat(outbox.to(email)).hasSize(2);
        assertThat(confirm(guest(), email).status()).isEqualTo(200);
    }

    @Test
    void noNewLinkForAConfirmedOrUnknownEmail() {
        for (var email : new String[] {newAccount("Ana"), newEmail("Nimeni")}) {
            assertThat(guest().post("/api/auth/resend-confirmation", Map.of("email", email)).status()).isEqualTo(204);
            assertThat(outbox.to(email)).isEmpty();
        }
    }

    @Test
    void theTokenIsNotKeptInTheDatabase() {
        var email = newEmail("Ioana");
        register(guest(), email, "Ioana", PASSWORD);
        var token = outbox.paramsFor(email).get("token");
        assertThat(jdbc.sql("select count(*) from email_links where token_hash = ?").param(token).query(Integer.class).single()).isZero();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "nou@macromate.local|Ana|scurta|400|Parola trebuie să aibă cel puțin 10 caractere.",
        "nou|Ana|macromate-dev-2026|400|Adresa de email nu e validă.",
        "nou@macromate.local|' '|macromate-dev-2026|400|Scrie un nume de cel mult 60 de caractere.",
        "FLORIN@macromate.local|Ana|macromate-dev-2026|409|Există deja un cont cu adresa asta."})
    void aWrongSignUpSaysWhy(String email, String name, String password, int status, String detail) {
        var response = register(guest(), email, name, password);
        assertThat(response.status()).isEqualTo(status);
        assertThat(response.detail()).isEqualTo(detail);
    }

    @Test
    void aRefusedSignUpLeavesNoKitchenBehind() {
        var before = kitchens();
        assertThat(register(guest(), newEmail("Ana"), "Ana", "scurta").status()).isEqualTo(400);
        assertThat(kitchens()).isEqualTo(before);
    }

    private int kitchens() {
        return jdbc.sql("select count(*) from kitchens").query(Integer.class).single();
    }
}
