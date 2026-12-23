package com.macromate.accounts;

import com.macromate.accounts.EmailLinks.Purpose;
import com.macromate.common.ApiException;
import com.macromate.common.Messages;
import com.macromate.data.User;
import com.macromate.email.EmailMessage;
import com.macromate.email.EmailProperties;
import com.macromate.email.EmailSender;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.util.UriComponentsBuilder;

/** The emails with a link. Not inside a transaction, which would keep a database connection busy while sending. */
@Component
@RequiredArgsConstructor
class AccountEmails {
    private final EmailLinks links;
    private final EmailSender sender;
    private final EmailProperties properties;
    private final Messages messages;

    void checkAvailable() {
        if (!StringUtils.hasText(properties.publicUrl())) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EmailUnavailable");
        }
    }

    void sendConfirmation(User user) {
        var token = links.create(Purpose.CONFIRM_ACCOUNT, user.getId(), null);
        send(user, user.getEmail(), "ConfirmAccount",
                link("/confirm-account?userId={userId}&token={token}", Map.of("userId", user.getId(), "token", token)));
    }

    void sendPasswordReset(User user) {
        var token = links.create(Purpose.RESET_PASSWORD, user.getId(), null);
        send(user, user.getEmail(), "ResetPassword",
                link("/reset-password?email={email}&token={token}", Map.of("email", user.getEmail(), "token", token)));
    }

    /** Goes to the new address, to prove it's theirs. */
    void sendEmailChange(User user, String newEmail) {
        var token = links.create(Purpose.CHANGE_EMAIL, user.getId(), newEmail);
        send(user, newEmail, "ChangeEmail",
                link("/confirm-email?userId={userId}&email={email}&token={token}", Map.of("userId", user.getId(), "email", newEmail, "token", token)));
    }

    private void send(User user, String to, String text, String link) {
        sender.send(new EmailMessage(to, messages.get(text + "Subject"), messages.get(text + "Text", user.getDisplayName(), link)));
    }

    private String link(String path, Map<String, ?> values) {
        var origin = StringUtils.trimTrailingCharacter(properties.publicUrl(), '/');
        return UriComponentsBuilder.fromUriString(origin + path).encode().buildAndExpand(values).toUriString();
    }
}
