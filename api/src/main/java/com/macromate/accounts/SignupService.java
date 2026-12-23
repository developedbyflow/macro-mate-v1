package com.macromate.accounts;

import com.macromate.accounts.EmailLinks.Purpose;
import com.macromate.auth.AccountService;
import com.macromate.auth.Emails;
import com.macromate.common.ApiException;
import com.macromate.data.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
class SignupService {
    private final AccountService accounts;
    private final AccountEmails emails;
    private final EmailLinks links;
    private final UserRepository users;
    private final TransactionTemplate transaction;

    /** The account can't be used until its email is confirmed. If the email isn't sent, they can ask for another. */
    void signUp(AccountRequests.SignUp request) {
        emails.checkAvailable();
        var user = transaction.execute(_ -> {
            var created = accounts.create(request.email(), request.displayName(), request.password());
            created.setEmailConfirmed(false);
            return created;
        });
        emails.sendConfirmation(user);
    }

    @Transactional
    UUID confirm(UUID userId, String token) {
        links.use(Purpose.CONFIRM_ACCOUNT, userId, token).orElseThrow(SignupService::invalidLink);
        var user = users.getReferenceById(userId);
        user.setEmailConfirmed(true);
        return user.getId();
    }

    /** Never says whether the account exists. */
    void resendConfirmation(String email) {
        emails.checkAvailable();
        users.findByNormalizedEmail(Emails.normalize(email))
                .filter(user -> !user.isEmailConfirmed())
                .ifPresent(emails::sendConfirmation);
    }

    static ApiException invalidLink() {
        return new ApiException(HttpStatus.BAD_REQUEST, "InvalidLink");
    }
}
