package com.macromate.admin;

import com.macromate.auth.AdminRole;
import com.macromate.data.UserRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
class UserRoles {
    private final UserRepository users;
    private final AdminRole admins;

    List<AdminUser> list() {
        var adminIds = users.findAdminIds();
        return users.findByDemoFalseOrderByDisplayName().stream()
                .map(user -> AdminUser.of(user, adminIds.contains(user.getId())))
                .toList();
    }

    @Transactional
    public AdminUser set(UUID userId, boolean admin) {
        var user = users.findById(userId).filter(u -> !u.isDemo()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (admin) {
            admins.give(userId);
        } else {
            admins.take(userId);
        }
        return AdminUser.of(user, admin);
    }
}
