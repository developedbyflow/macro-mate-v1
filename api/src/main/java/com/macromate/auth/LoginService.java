package com.macromate.auth;

import com.macromate.data.User;
import com.macromate.data.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LoginService {
    private static final int MAX_FAILED = 5;
    private static final Duration LOCKOUT = Duration.ofMinutes(5);

    public sealed interface Result {
        record Success(UUID userId) implements Result {}
        record WrongCredentials() implements Result {}
        record EmailNotConfirmed() implements Result {}
        record LockedOut() implements Result {}
    }

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final String nobodysHash;

    LoginService(UserRepository users, PasswordEncoder passwords) {
        this.users = users;
        this.passwords = passwords;
        this.nobodysHash = passwords.encode(UUID.randomUUID().toString());
    }

    /** Answers with a result, not an exception: an exception would roll back the count of wrong passwords. */
    @Transactional
    Result login(LoginRequest request) {
        var user = users.findForLogin(Emails.normalize(request.email())).orElse(null);
        if (user == null) {
            // The same work as for a real account, so the time taken doesn't say which emails have one.
            passwords.matches(request.password(), nobodysHash);
            return new Result.WrongCredentials();
        }
        if (!user.isEmailConfirmed()) {
            return passwords.matches(request.password(), user.getPasswordHash())
                    ? new Result.EmailNotConfirmed()
                    : new Result.WrongCredentials();
        }
        return check(user, request.password());
    }

    /** Asks someone already logged in for their password again; the wrong ones count as at login. */
    @Transactional
    public Result check(UUID userId, String password) {
        return users.findForLogin(userId).map(user -> check(user, password)).orElseGet(Result.WrongCredentials::new);
    }

    private Result check(User user, String password) {
        if (isLockedOut(user)) {
            return new Result.LockedOut();
        }
        if (passwords.matches(password, user.getPasswordHash())) {
            user.setAccessFailedCount(0);
            return new Result.Success(user.getId());
        }
        return countFailure(user) ? new Result.LockedOut() : new Result.WrongCredentials();
    }

    private static boolean isLockedOut(User user) {
        return user.isLockoutEnabled() && user.getLockoutEnd() != null && user.getLockoutEnd().isAfter(Instant.now());
    }

    private static boolean countFailure(User user) {
        if (!user.isLockoutEnabled()) {
            return false;
        }
        user.setAccessFailedCount(user.getAccessFailedCount() + 1);
        if (user.getAccessFailedCount() < MAX_FAILED) {
            return false;
        }
        user.setAccessFailedCount(0);
        user.setLockoutEnd(Instant.now().plus(LOCKOUT));
        return true;
    }
}
