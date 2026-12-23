package com.macromate.accounts;

import com.macromate.auth.LoginSessions;
import com.macromate.auth.MeResponse;
import com.macromate.common.RateLimited;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** For people without an account yet. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
class SignupController {
    private final SignupService signups;
    private final DemoAccounts demos;
    private final LoginSessions sessions;

    @RateLimited
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void register(@RequestBody AccountRequests.SignUp body) {
        signups.signUp(body);
    }

    @RateLimited
    @PostMapping("/confirm-account")
    MeResponse confirmAccount(@RequestBody AccountRequests.ConfirmAccount body, HttpServletRequest request, HttpServletResponse response) {
        return sessions.start(signups.confirm(body.userId(), body.token()), request, response);
    }

    @RateLimited
    @PostMapping("/resend-confirmation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resendConfirmation(@RequestBody AccountRequests.ResendConfirmation body) {
        signups.resendConfirmation(body.email());
    }

    @RateLimited
    @PostMapping("/demo")
    MeResponse demo(HttpServletRequest request, HttpServletResponse response) {
        return sessions.start(demos.start(), request, response);
    }
}
