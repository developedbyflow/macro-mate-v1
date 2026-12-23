package com.macromate.auth;

import com.macromate.data.UserRepository;
import com.macromate.sync.ProfileService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;

/** Logs someone in once we know who they are: after a password, or after making an account. */
@Component
@RequiredArgsConstructor
public class LoginSessions {
    private final SecurityContextRepository securityContexts;
    private final ProfileService profiles;
    private final UserRepository users;
    private final FindByIndexNameSessionRepository<?> stored;

    public MeResponse start(UUID userId, HttpServletRequest request, HttpServletResponse response) {
        // A new session id at login: one planted in the browser before it is worth nothing afterwards.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(userId.toString(), null, List.of()));
        SecurityContextHolder.setContext(context);
        securityContexts.saveContext(context, request, response);
        return describe(userId).orElseThrow();
    }

    /** Logs them out everywhere, except in the browser that sent this request. */
    public void endOthers(UUID userId, HttpServletRequest request) {
        var current = request.getSession(false);
        for (var id : stored.findByPrincipalName(userId.toString()).keySet()) {
            if (current == null || !id.equals(current.getId())) {
                stored.deleteById(id);
            }
        }
    }

    public void endAll(UUID userId) {
        stored.findByPrincipalName(userId.toString()).keySet().forEach(stored::deleteById);
    }

    /** Empty when the account was deleted while still logged in. */
    public Optional<MeResponse> describe(UUID userId) {
        return users.findById(userId).map(user -> {
            profiles.ensureProfile(userId);
            return MeResponse.of(user, users.isAdmin(userId));
        });
    }
}
