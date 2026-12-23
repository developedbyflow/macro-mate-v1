package com.macromate.accounts;

import com.macromate.auth.AccountService;
import com.macromate.common.ApiException;
import com.macromate.common.Messages;
import com.macromate.common.RateLimitProperties;
import com.macromate.data.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lets someone try the app without signing up: an account with sample data, deleted after a day. */
@Slf4j
@Service
@RequiredArgsConstructor
class DemoAccounts {
    private static final Duration LIFETIME = Duration.ofHours(24);

    private final AccountService accounts;
    private final AccountDeletion deletion;
    private final DemoData data;
    private final UserRepository users;
    private final RateLimitProperties limits;
    private final Messages messages;

    @Transactional
    UUID start() {
        if (users.countByDemoTrue() >= limits.demoMaxActive()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "DemoUnavailable");
        }
        var email = "demo-" + UUID.randomUUID().toString().replace("-", "") + "@demo.invalid";
        // Nobody knows this password: a demo is entered only through the session it starts with.
        var user = accounts.create(email, messages.get("DemoName"), UUID.randomUUID().toString());
        user.setDemo(true);
        user.setDemoExpiresAt(Instant.now().plus(LIFETIME));
        data.addTo(user);
        return user.getId();
    }

    @Scheduled(fixedDelay = 30, timeUnit = TimeUnit.MINUTES)
    void deleteExpired() {
        deleteExpired(Instant.now());
    }

    void deleteExpired(Instant now) {
        for (var user : users.findByDemoTrueAndDemoExpiresAtBefore(now)) {
            try {
                deletion.delete(user.getId());
                log.info("Deleted the expired demo account {}", user.getId());
            } catch (RuntimeException e) {
                log.error("Deleting the expired demo account {} failed", user.getId(), e);
            }
        }
    }
}
