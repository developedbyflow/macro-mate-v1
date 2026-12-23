package com.macromate.commands;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.macromate.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class ServerCommandsTest extends ApiTest {
    @Autowired
    private ServerCommands commands;

    private String run(String... args) {
        return commands.run(args, () -> PASSWORD);
    }

    private void assertRefused(String message, String... args) {
        assertThatThrownBy(() -> run(args)).isInstanceOf(ServerCommands.Refused.class).hasMessage(message);
    }

    @Test
    void makesAnAccountAndAnAdmin() {
        var email = newEmail("ana");
        assertThat(run("create-user", "--email", email, "--name", "Ana")).isEqualTo("Contul " + email + " a fost creat.");
        var ana = login(email);
        assertThat(ana.get("/api/auth/me").body().get("isAdmin").asBoolean()).isFalse();

        assertThat(run("set-role", "--email", email.toUpperCase(), "--role", "admin")).isEqualTo("Contul " + email + " are acum rolul admin.");
        assertThat(ana.get("/api/auth/me").body().get("isAdmin").asBoolean()).isTrue();
        run("set-role", "--email", email, "--role", "user");
        assertThat(ana.get("/api/auth/me").body().get("isAdmin").asBoolean()).isFalse();
    }

    @Test
    void addsTheStartingFoodsOnce() {
        jdbc.sql("delete from foods where name = 'Afine' and kitchen_id is null").update();
        assertThat(run("seed-foods", "--as", ADMIN)).isEqualTo("Am adăugat 1 alimente.");
        assertThat(run("seed-foods", "--as", ADMIN)).isEqualTo("Am adăugat 0 alimente.");
    }

    @Test
    void saysWhatIsWrong() {
        assertRefused("Folosire: create-user --email adresa@exemplu.ro --name Nume", "create-user", "--email", "a@b.ro");
        assertRefused("Folosire: set-role --email adresa@exemplu.ro --role admin|user", "set-role", "--email", ADMIN, "--role", "boss");
        assertRefused("Nu există contul x@y.ro.", "seed-foods", "--as", "x@y.ro");
        assertRefused("Ești singurul admin. Dă întâi rolul de admin altcuiva.", "set-role", "--email", ADMIN, "--role", "user");
        assertThatThrownBy(() -> commands.run(new String[] {"create-user", "--email", newEmail("x"), "--name", "X"}, () -> "scurt"))
                .isInstanceOf(ServerCommands.Refused.class).hasMessageContaining("10");
    }
}
