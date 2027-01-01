package com.macromate.accounts;

import com.macromate.auth.AdminRole;
import com.macromate.auth.LoginSessions;
import com.macromate.common.ApiException;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import com.macromate.kitchens.KitchenService;
import com.macromate.sync.SyncWriter;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/** Deletes an account and all its data, for good. What it added to a shared kitchen stays with the others. */
@Service
@RequiredArgsConstructor
class AccountDeletion {
    private static final List<String> PERSONAL_TABLES =
            List.of("journal_entries", "day_plans", "weight_entries", "measurements", "user_profiles", "food_reports", "ai_usage");

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final KitchenService kitchens;
    private final AdminRole admins;
    private final LoginSessions sessions;
    private final SyncWriter writer;
    private final JdbcClient jdbc;

    void deleteOwn(UUID userId, String password) {
        var user = users.getLoggedIn(userId);
        if (!user.isDemo() && !passwords.matches(password, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WrongCurrentPassword");
        }
        delete(userId);
    }

    /** Takes turns with the other writes, so nobody can join the kitchen while it's being deleted. */
    void delete(UUID userId) {
        writer.write(_ -> {
            users.findById(userId).ifPresent(this::deleteWithData);
            return null;
        });
        sessions.endAll(userId);
    }

    private void deleteWithData(User user) {
        admins.requireAnother(user.getId());
        for (var table : PERSONAL_TABLES) {
            jdbc.sql("delete from " + table + " where user_id = ?").param(user.getId()).update();
        }
        jdbc.sql("delete from kitchen_invites where created_by = ?").param(user.getId()).update();
        kitchens.forget(user);
        users.delete(user);
    }
}
