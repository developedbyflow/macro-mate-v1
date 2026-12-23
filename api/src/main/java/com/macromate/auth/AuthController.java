package com.macromate.auth;

import com.macromate.common.ApiException;
import com.macromate.common.RateLimited;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
class AuthController {
    private final LoginService logins;
    private final LoginSessions sessions;
    private final CurrentUser me;

    @RateLimited
    @PostMapping("/login")
    MeResponse login(@RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        return switch (logins.login(body)) {
            case LoginService.Result.Success(var userId) -> sessions.start(userId, request, response);
            case LoginService.Result.WrongCredentials() -> throw new ApiException(HttpStatus.UNAUTHORIZED, "InvalidCredentials");
            case LoginService.Result.EmailNotConfirmed() -> throw new ApiException(HttpStatus.FORBIDDEN, "EmailNotConfirmed");
            case LoginService.Result.LockedOut() -> throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TooManyAttempts");
        };
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response, SecurityContextHolder.getContext().getAuthentication());
    }

    @GetMapping("/me")
    ResponseEntity<MeResponse> me() {
        return sessions.describe(me.id())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
    }
}
