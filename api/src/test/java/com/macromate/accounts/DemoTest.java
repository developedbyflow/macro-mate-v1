package com.macromate.accounts;

import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiTest;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class DemoTest extends ApiTest {
    @Autowired
    private DemoAccounts demos;

    private int count(String sql, Object id) {
        return jdbc.sql("select count(*) from " + sql + " = ?").param(id).query(Integer.class).single();
    }

    private static List<String> names(JsonNode rows) {
        return StreamSupport.stream(rows.spliterator(), false).map(row -> row.get("name").asString()).distinct().toList();
    }

    @Test
    void aDemoAccountComesWithSampleDataInTheLanguageOfTheRequest() {
        var demo = guest().speaking("en");
        var me = demo.post("/api/auth/demo", null).body();
        assertThat(me.get("isDemo").asBoolean()).isTrue();
        assertThat(Instant.parse(me.get("demoExpiresAt").asString())).isBetween(Instant.now().plus(Duration.ofHours(23)), Instant.now().plus(Duration.ofHours(24)));

        var view = demo.pull(0);
        assertThat(names(view.get("recipes"))).containsExactlyInAnyOrder("Spinach omelette", "Chicken with rice and broccoli", "Oats with blueberries and walnuts");
        assertThat(names(view.get("recipeVariants"))).contains("350 kcal");
        assertThat(view.at("/mealPlans/0/meals")).hasSize(4);
        assertThat(view.get("pantryItems")).hasSize(12);
        assertThat(names(view.get("recipeTags"))).containsExactlyInAnyOrder("quick", "to go", "dessert");
        assertThat(view.at("/recipes").toString()).contains("\"to go\"").doesNotContain("to_go");
        assertThat(view.get("weightEntries")).hasSize(8);
        assertThat(view.get("dayPlans")).hasSize(7);
        assertThat(view.get("journalEntries")).hasSize(6 * 5 + 1);
        assertThat(names(view.get("journalEntries"))).contains("Salmon");
        assertThat(view.at("/userProfiles/0/targetKcal").asInt()).isEqualTo(1800);

        var romanian = guest();
        romanian.post("/api/auth/demo", null);
        assertThat(names(romanian.pull(0).get("recipes"))).contains("Omletă cu spanac");
    }

    @Test
    void aDemoAccountCannotChangeItsEmailOrPassword() {
        var demo = guest();
        demo.post("/api/auth/demo", null);
        assertThat(demo.post("/api/auth/me/password", Map.of("currentPassword", "x", "newPassword", "parola-noua-2026")).status()).isEqualTo(403);
        assertThat(demo.post("/api/auth/me/email", Map.of("newEmail", newEmail("x"), "currentPassword", "x")).status()).isEqualTo(403);
    }

    @Test
    void aDemoAccountIsDeletedWithoutAPassword() {
        var demo = guest();
        var id = UUID.fromString(demo.post("/api/auth/demo", null).body().get("id").asString());
        assertThat(demo.post("/api/auth/me/delete", Collections.singletonMap("password", null)).status()).isEqualTo(204);
        assertThat(count("users where id", id)).isZero();
    }

    @Test
    void onlyExpiredDemoAccountsAreRemoved() {
        var demo = guest();
        var id = UUID.fromString(demo.post("/api/auth/demo", null).body().get("id").asString());
        var ana = newUser("Ana");

        demos.deleteExpired(Instant.now().plus(Duration.ofHours(23)));
        assertThat(demo.get("/api/auth/me").status()).isEqualTo(200);
        demos.deleteExpired(Instant.now().plus(Duration.ofHours(25)));

        assertThat(demo.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(count("users where id", id)).isZero();
        assertThat(count("journal_entries where user_id", id)).isZero();
        assertThat(count("recipes where created_by", id)).isZero();
        assertThat(ana.get("/api/auth/me").status()).isEqualTo(200);
    }
}
