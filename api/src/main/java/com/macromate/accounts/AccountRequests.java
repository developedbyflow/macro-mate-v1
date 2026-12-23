package com.macromate.accounts;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What the account endpoints receive. A password never shows in {@code toString}, which could end up in a log. */
final class AccountRequests {
    private AccountRequests() {}

    record SignUp(String email, String displayName, String password) {
        SignUp {
            email = trim(email);
            displayName = trim(displayName);
            password = orEmpty(password);
        }

        @Override
        public String toString() {
            return "SignUp[email=" + email + "]";
        }
    }

    record ConfirmAccount(UUID userId, String token) {}

    record ResendConfirmation(String email) {
        ResendConfirmation {
            email = trim(email);
        }
    }

    record ForgotPassword(String email) {
        ForgotPassword {
            email = trim(email);
        }
    }

    record ResetPassword(String email, String token, String password) {
        ResetPassword {
            email = trim(email);
            password = orEmpty(password);
        }

        @Override
        public String toString() {
            return "ResetPassword[email=" + email + "]";
        }
    }

    record ConfirmEmail(UUID userId, String email, String token) {
        ConfirmEmail {
            email = trim(email);
        }
    }

    record ChangeName(String displayName) {
        ChangeName {
            displayName = trim(displayName);
        }
    }

    record ChangePassword(String currentPassword, String newPassword) {
        ChangePassword {
            currentPassword = orEmpty(currentPassword);
            newPassword = orEmpty(newPassword);
        }

        @Override
        public String toString() {
            return "ChangePassword[]";
        }
    }

    record ChangeEmail(String newEmail, String currentPassword) {
        ChangeEmail {
            newEmail = trim(newEmail);
            currentPassword = orEmpty(currentPassword);
        }

        @Override
        public String toString() {
            return "ChangeEmail[newEmail=" + newEmail + "]";
        }
    }

    /** A demo account has no password to send. */
    record DeleteAccount(@Nullable String password) {
        DeleteAccount {
            password = orEmpty(password);
        }

        @Override
        public String toString() {
            return "DeleteAccount[]";
        }
    }

    private static String trim(String text) {
        return orEmpty(text).trim();
    }

    private static String orEmpty(String text) {
        return text == null ? "" : text;
    }
}
