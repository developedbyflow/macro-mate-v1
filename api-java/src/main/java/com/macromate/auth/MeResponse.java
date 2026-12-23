package com.macromate.auth;

import com.macromate.data.User;
import java.time.Instant;
import java.util.UUID;

public record MeResponse(UUID id, String email, String displayName, boolean isAdmin, boolean isDemo, Instant demoExpiresAt) {

    static MeResponse of(User user, boolean isAdmin) {
        return new MeResponse(user.getId(), user.getEmail(), user.getDisplayName(), isAdmin, user.isDemo(), user.getDemoExpiresAt());
    }
}
