package com.macromate.accounts;

import com.macromate.auth.CurrentUser;
import com.macromate.auth.LoginSessions;
import com.macromate.auth.MeResponse;
import com.macromate.common.RateLimited;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** For people who have an account. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
class AccountController {
    private final AccountSettings settings;
    private final AccountDeletion deletion;
    private final LoginSessions sessions;
    private final CurrentUser me;

    @RateLimited
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgotPassword(@RequestBody AccountRequests.ForgotPassword body) {
        settings.forgotPassword(body.email());
    }

    /** Whoever was in the account is logged out, in case the password was changed because someone else knew it. */
    @RateLimited
    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@RequestBody AccountRequests.ResetPassword body) {
        sessions.endAll(settings.resetPassword(body));
    }

    @RateLimited
    @PostMapping("/confirm-email")
    MeResponse confirmEmail(@RequestBody AccountRequests.ConfirmEmail body) {
        settings.confirmEmail(body);
        return sessions.describe(body.userId()).orElseThrow();
    }

    @PutMapping("/me/name")
    MeResponse changeName(@RequestBody AccountRequests.ChangeName body) {
        settings.changeName(me.id(), body.displayName());
        return sessions.describe(me.id()).orElseThrow();
    }

    @RateLimited
    @PostMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePassword(@RequestBody AccountRequests.ChangePassword body, HttpServletRequest request) {
        settings.changePassword(me.id(), body);
        sessions.endOthers(me.id(), request);
    }

    @RateLimited
    @PostMapping("/me/email")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void changeEmail(@RequestBody AccountRequests.ChangeEmail body) {
        settings.changeEmail(me.id(), body);
    }

    @RateLimited
    @PostMapping("/me/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteAccount(@RequestBody AccountRequests.DeleteAccount body, HttpServletRequest request, HttpServletResponse response) {
        deletion.deleteOwn(me.id(), body.password());
        new SecurityContextLogoutHandler().logout(request, response, SecurityContextHolder.getContext().getAuthentication());
    }
}
