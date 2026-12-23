package com.macromate.accounts;

import com.macromate.accounts.EmailLinks.Purpose;
import com.macromate.auth.AccountService;
import com.macromate.auth.Emails;
import com.macromate.auth.LoginService;
import com.macromate.common.ApiException;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What people change in their own account: name, password, email. */
@Service
@RequiredArgsConstructor
class AccountSettings {
    private final AccountService accounts;
    private final AccountEmails emails;
    private final EmailLinks links;
    private final LoginService logins;
    private final PasswordEncoder passwords;
    private final UserRepository users;

    @Transactional
    void changeName(UUID userId, String name) {
        accounts.checkName(name);
        users.getLoggedIn(userId).setDisplayName(name);
    }

    @Transactional
    void changePassword(UUID userId, AccountRequests.ChangePassword request) {
        var user = notDemo(users.getLoggedIn(userId));
        if (!passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WrongCurrentPassword");
        }
        accounts.setPassword(user, request.newPassword());
        links.cancelAll(userId);
    }

    /** Never says whether the account exists. */
    void forgotPassword(String email) {
        emails.checkAvailable();
        users.findByNormalizedEmail(Emails.normalize(email)).ifPresent(emails::sendPasswordReset);
    }

    /** Also unlocks an account locked by wrong passwords. If the new password is refused, the link stays good. */
    @Transactional
    UUID resetPassword(AccountRequests.ResetPassword request) {
        var user = users.findByNormalizedEmail(Emails.normalize(request.email())).orElseThrow(SignupService::invalidLink);
        links.use(Purpose.RESET_PASSWORD, user.getId(), request.token()).orElseThrow(SignupService::invalidLink);
        accounts.setPassword(user, request.password());
        user.setAccessFailedCount(0);
        user.setLockoutEnd(null);
        links.cancelAll(user.getId());
        return user.getId();
    }

    /** Only sends the link; the email changes in {@link #confirmEmail}. */
    void changeEmail(UUID userId, AccountRequests.ChangeEmail request) {
        var user = notDemo(users.getLoggedIn(userId));
        switch (logins.check(userId, request.currentPassword())) {
            case LoginService.Result.Success _ -> { }
            case LoginService.Result.LockedOut _ -> throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TooManyAttempts");
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "WrongCurrentPassword");
        }
        if (request.newEmail().equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SameEmail");
        }
        accounts.checkEmail(request.newEmail());
        emails.checkAvailable();
        emails.sendEmailChange(user, request.newEmail());
    }

    @Transactional
    void confirmEmail(AccountRequests.ConfirmEmail request) {
        var link = links.use(Purpose.CHANGE_EMAIL, request.userId(), request.token())
                .filter(used -> used.newEmail().equals(request.email()))
                .orElseThrow(SignupService::invalidLink);
        accounts.checkEmail(link.newEmail());
        accounts.setEmail(users.getReferenceById(request.userId()), link.newEmail());
        links.cancelAll(request.userId());
    }

    private static User notDemo(User user) {
        if (user.isDemo()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "DemoNotAllowed");
        }
        return user;
    }
}
