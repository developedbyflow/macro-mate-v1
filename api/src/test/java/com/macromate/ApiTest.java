package com.macromate;

import com.macromate.auth.AccountService;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** The whole API, over real HTTP, on a PostgreSQL started only for the tests. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = "storage.path=target/test-storage")
@ActiveProfiles("dev")
@Import(ApiTest.TestBeans.class)
public abstract class ApiTest {
    protected static final String PASSWORD = "macromate-dev-2026";
    protected static final String ADMIN = "florin@macromate.local";

    @LocalServerPort
    private int port;
    @Autowired
    private AccountService accounts;
    @Autowired
    protected JdbcClient jdbc;
    @Autowired
    protected Outbox outbox;
    @Autowired
    protected FakeDeepSeek deepSeek;

    @TestConfiguration(proxyBeanMethods = false)
    static class TestBeans {
        @Bean
        @ServiceConnection
        PostgreSQLContainer postgres() {
            return new PostgreSQLContainer("postgres:18");
        }

        @Bean
        @Primary
        Outbox outbox() {
            return new Outbox();
        }

        @Bean
        FakeDeepSeek fakeDeepSeek() {
            return new FakeDeepSeek();
        }

        @Bean
        DynamicPropertyRegistrar deepSeekAddress(FakeDeepSeek deepSeek) {
            return properties -> {
                properties.add("deepseek.base-url", deepSeek::url);
                properties.add("deepseek.api-key", () -> "test-key");
            };
        }
    }

    /** Someone not logged in, with an address of their own for the rate limits. */
    protected ApiClient guest() {
        return new ApiClient("http://localhost:" + port);
    }

    protected ApiClient login(String email) {
        var client = guest();
        var response = client.post("/api/auth/login", new Credentials(email, PASSWORD));
        if (response.status() != 200) {
            throw new AssertionError("Login of " + email + " answered " + response.status());
        }
        return client;
    }

    protected static String newEmail(String name) {
        return name.toLowerCase() + "-" + UUID.randomUUID() + "@macromate.local";
    }

    protected String newAccount(String name) {
        var email = newEmail(name);
        // Made outside a request, which would bring its own language.
        LocaleContextHolder.setLocale(Locale.of("ro"));
        try {
            accounts.create(email, name, PASSWORD);
        } finally {
            LocaleContextHolder.resetLocaleContext();
        }
        return email;
    }

    protected ApiClient newUser(String name) {
        return login(newAccount(name));
    }

    public record Credentials(String email, String password) {}
}
