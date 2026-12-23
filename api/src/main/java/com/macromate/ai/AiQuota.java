package com.macromate.ai;

import com.macromate.common.ApiException;
import com.macromate.common.RateLimitProperties;
import com.macromate.data.UserRepository;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** How many AI requests are left today, for one person and for everyone. Admins have no daily limit. */
@Component
@RequiredArgsConstructor
class AiQuota {
    private final UserRepository users;
    private final RateLimitProperties limits;
    private final JdbcClient jdbc;

    /** Counts first and checks after: parallel requests can't pass together, and a refusal undoes the count. */
    @Transactional
    public void use(UUID userId) {
        if (users.isAdmin(userId)) {
            return;
        }
        var today = LocalDate.now(ZoneOffset.UTC);
        var allowed = users.getLoggedIn(userId).isDemo() ? limits.aiPerDemoPerDay() : limits.aiPerUserPerDay();
        var used = jdbc.sql("""
                        insert into ai_usage (user_id, day, count) values (:userId, :today, 1)
                        on conflict (user_id, day) do update set count = ai_usage.count + 1
                        returning count""")
                .param("userId", userId).param("today", today)
                .query(Integer.class).single();
        if (used > allowed) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AiDailyLimit", String.valueOf(allowed));
        }
        var usedByAll = jdbc.sql("select sum(count) from ai_usage where day = :today").param("today", today).query(Long.class).single();
        if (usedByAll > limits.aiTotalPerDay()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AiTotalLimit");
        }
    }
}
