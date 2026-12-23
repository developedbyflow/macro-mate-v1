package com.macromate.admin;

import com.macromate.data.User;
import java.util.UUID;

record AdminUser(UUID id, String displayName, String email, boolean isAdmin, boolean emailConfirmed) {
    static AdminUser of(User user, boolean isAdmin) {
        return new AdminUser(user.getId(), user.getDisplayName(), user.getEmail(), isAdmin, user.isEmailConfirmed());
    }
}
