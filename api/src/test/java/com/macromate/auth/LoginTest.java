package com.macromate.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class LoginTest extends ApiTest {
    private static final Credentials NOBODY = new Credentials("nimeni@macromate.local", "parola-gresita");

    @Test
    void theAdminOfTheTestAccountsIsTheFirst() {
        var me = login("  FLORIN@macromate.local ").get("/api/auth/me").body();
        assertThat(me.get("email").asString()).isEqualTo(ADMIN);
        assertThat(me.get("isAdmin").asBoolean()).isTrue();
        assertThat(me.get("isDemo").asBoolean()).isFalse();
        assertThat(me.get("demoExpiresAt").isNull()).isTrue();
        assertThat(newUser("Ana").get("/api/auth/me").body().get("isAdmin").asBoolean()).isFalse();
    }

    @Test
    void theFirstLoginMakesAnEmptyProfile() {
        assertThat(newUser("Ana").pull(0).get("userProfiles")).hasSize(1);
    }

    @Test
    void theCookieIsKeptFor90DaysAndHiddenFromScripts() {
        var response = guest().post("/api/auth/login", new Credentials(newAccount("Ana"), PASSWORD));
        assertThat(response.headers().firstValue("Set-Cookie").orElseThrow())
                .startsWith("mm_session=").contains("Max-Age=7776000").contains("HttpOnly").contains("SameSite=Lax");
    }

    @Test
    void theCookieIsSentAgainAfterAWeek() {
        var ana = newUser("Ana");
        assertThat(ana.get("/api/auth/me").headers().firstValue("Set-Cookie")).isEmpty();
        var id = ana.get("/api/auth/me").body().get("id").asString();

        jdbc.sql("update spring_session set creation_time = creation_time - 8 * 86400000::bigint where principal_name = ?").param(id).update();

        assertThat(ana.get("/api/auth/me").headers().firstValue("Set-Cookie").orElseThrow()).startsWith("mm_session=");
        assertThat(ana.get("/api/auth/me").headers().firstValue("Set-Cookie")).isEmpty();
    }

    @Test
    void logoutEndsTheSession() {
        var ana = newUser("Ana");
        assertThat(ana.post("/api/auth/logout", null).status()).isEqualTo(204);
        assertThat(ana.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(guest().post("/api/auth/logout", null).status()).isEqualTo(401);
    }

    @Test
    void aGuestGetsNoSession() {
        var response = guest().get("/api/auth/me");
        assertThat(response.status()).isEqualTo(401);
        assertThat(response.headers().firstValue("Set-Cookie")).isEmpty();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', nullValues = "none", value = {
        "en|Wrong email or password.",
        "en-US,en;q=0.9|Wrong email or password.",
        "ro|Email sau parolă greșită.",
        "fr|Email sau parolă greșită.",
        "none|Email sau parolă greșită."})
    void aWrongLoginAnswersInTheLanguageOfTheRequest(String language, String expected) {
        var response = guest().speaking(language).post("/api/auth/login", NOBODY);
        assertThat(response.status()).isEqualTo(401);
        assertThat(response.detail()).isEqualTo(expected);
    }

    @Test
    void fiveWrongPasswordsLockTheAccount() {
        var email = newAccount("Ana");
        var guest = guest();
        for (var i = 0; i < 4; i++) {
            assertThat(guest.post("/api/auth/login", new Credentials(email, "gresita-" + i)).status()).isEqualTo(401);
        }
        var fifth = guest.post("/api/auth/login", new Credentials(email, "gresita-5"));
        assertThat(fifth.status()).isEqualTo(429);
        assertThat(fifth.detail()).startsWith("Prea multe încercări.");
        assertThat(guest.post("/api/auth/login", new Credentials(email, PASSWORD)).status()).isEqualTo(429);
    }

    @Test
    void anUnconfirmedAccountIsToldSoOnlyWithTheRightPassword() {
        var email = newAccount("Ana");
        jdbc.sql("update users set email_confirmed = false where email = ?").param(email).update();

        assertThat(guest().post("/api/auth/login", new Credentials(email, PASSWORD)).status()).isEqualTo(403);
        assertThat(guest().post("/api/auth/login", new Credentials(email, "alta-parola")).status()).isEqualTo(401);
    }

    @Test
    void aDeletedAccountIsLoggedOut() {
        var ana = newUser("Ana");
        jdbc.sql("delete from users where id = ?").param(UUID.fromString(ana.get("/api/auth/me").body().get("id").asString())).update();
        assertThat(ana.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(ana.get("/api/sync?since=0").status()).isEqualTo(401);
    }

    @Test
    void tooManyLoginsFromOneAddressAreRefused() {
        var one = guest().speaking("en");
        for (var i = 0; i < 10; i++) {
            assertThat(one.post("/api/auth/login", NOBODY).status()).isEqualTo(401);
        }
        var refused = one.post("/api/auth/login", NOBODY);
        assertThat(refused.status()).isEqualTo(429);
        assertThat(refused.detail()).isEqualTo("Too many requests. Try again in 1 min.");
        assertThat(refused.headers().firstValueAsLong("Retry-After").orElseThrow()).isBetween(1L, 60L);

        assertThat(guest().post("/api/auth/login", NOBODY).status()).isEqualTo(401);
    }
}
