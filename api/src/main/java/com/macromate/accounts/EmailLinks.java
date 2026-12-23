package com.macromate.accounts;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The secret in a link sent by email, which proves the person reads that mailbox. Works once, for 2 hours. */
@Component
@RequiredArgsConstructor
class EmailLinks {
    private static final Duration LIFETIME = Duration.ofHours(2);
    private static final int TOKEN_BYTES = 32;

    enum Purpose { CONFIRM_ACCOUNT, RESET_PASSWORD, CHANGE_EMAIL }

    /** {@code newEmail} is set only for {@code CHANGE_EMAIL}. */
    record Used(String newEmail) {}

    private final JdbcClient jdbc;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    String create(Purpose purpose, UUID userId, String newEmail) {
        jdbc.sql("delete from email_links where expires_at < now()").update();

        var bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        var token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbc.sql("insert into email_links (token_hash, user_id, purpose, new_email, expires_at) values (?, ?, ?, ?, ?)")
                .params(hash(token), userId, purpose.name(), newEmail, Instant.now().plus(LIFETIME).atOffset(ZoneOffset.UTC))
                .update();
        return token;
    }

    /** Empty when the link is wrong, expired or used. Deleting and checking in one step lets it work only once. */
    @Transactional
    Optional<Used> use(Purpose purpose, UUID userId, String token) {
        if (userId == null || token == null) {
            return Optional.empty();
        }
        return jdbc.sql("""
                        delete from email_links
                        where token_hash = ? and user_id = ? and purpose = ? and expires_at > now()
                        returning new_email
                        """)
                .params(hash(token), userId, purpose.name())
                .query((row, _) -> new Used(row.getString("new_email")))
                .optional();
    }

    /** After a password or email change, the links sent before it must not work anymore. */
    void cancelAll(UUID userId) {
        jdbc.sql("delete from email_links where user_id = ?").param(userId).update();
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
