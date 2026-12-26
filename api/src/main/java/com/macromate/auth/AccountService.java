package com.macromate.auth;

import com.macromate.common.ApiException;
import com.macromate.common.Messages;
import com.macromate.data.Kitchen;
import com.macromate.data.RecipeTag;
import com.macromate.data.RecipeTags;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AccountService {
    private static final int MIN_PASSWORD = 10;
    private static final int MAX_NAME = 60;

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final EntityManager entities;
    private final SyncWriter writer;
    private final Messages messages;

    /** A confirmed account, alone in a kitchen of its own. */
    @Transactional
    public User create(String email, String displayName, String password) {
        var kitchen = new Kitchen();
        kitchen.setId(UUID.randomUUID());
        kitchen.setCreatedAt(Instant.now());
        entities.persist(kitchen);

        var user = createIn(kitchen.getId(), email, displayName, password);
        kitchen.setOwnerId(user.getId());
        addStartingTags(user);
        return user;
    }

    /** In the language of the person, who can then change them. */
    private void addStartingTags(User user) {
        writer.write(stamp -> {
            for (var code : RecipeTags.STARTING) {
                var tag = new RecipeTag();
                tag.setId(UUID.randomUUID());
                tag.setName(messages.get("RecipeTag." + code));
                tag.setKitchenId(user.getKitchenId());
                tag.setCreatedBy(user.getId());
                tag.setCreatedAt(stamp.now());
                tag.setUpdatedAt(stamp.now());
                tag.setVersion(stamp.version());
                entities.persist(tag);
            }
            return null;
        });
    }

    /** A confirmed account in a kitchen that exists already. */
    @Transactional
    public User createIn(UUID kitchenId, String email, String displayName, String password) {
        checkName(displayName);
        checkEmail(email);

        var user = new User();
        user.setId(UUID.randomUUID());
        user.setDisplayName(displayName);
        setEmail(user, email);
        setPassword(user, password);
        user.setConcurrencyStamp(UUID.randomUUID().toString());
        user.setLockoutEnabled(true);
        user.setKitchenId(kitchenId);
        entities.persist(user);
        return user;
    }

    public void setPassword(User user, String password) {
        if (password.isBlank() || password.length() < MIN_PASSWORD) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PasswordTooShort", String.valueOf(MIN_PASSWORD));
        }
        user.setPasswordHash(passwords.encode(password));
        user.setSecurityStamp(UUID.randomUUID().toString());
    }

    /** People log in with their email, so it's also the user name. */
    public void setEmail(User user, String email) {
        user.setEmail(email);
        user.setNormalizedEmail(Emails.normalize(email));
        user.setUserName(email);
        user.setNormalizedUserName(Emails.normalize(email));
        user.setEmailConfirmed(true);
        user.setSecurityStamp(UUID.randomUUID().toString());
    }

    public void checkEmail(String email) {
        if (!Emails.isValid(email)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "InvalidEmail");
        }
        if (users.findByNormalizedEmail(Emails.normalize(email)).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "DuplicateEmail");
        }
    }

    public void checkName(String displayName) {
        if (displayName.isEmpty() || displayName.length() > MAX_NAME) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DisplayNameInvalid");
        }
    }
}
