package com.macromate.kitchens;

import com.macromate.auth.AccountService;
import com.macromate.auth.Emails;
import com.macromate.common.ApiException;
import com.macromate.data.KitchenInvite;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** An invite is a link that lets one person into a kitchen, once, within 7 days. */
@Service
@RequiredArgsConstructor
class InviteService {
    private static final Duration LIFETIME = Duration.ofDays(7);
    private static final int TOKEN_BYTES = 24;

    private final EntityManager entities;
    private final UserRepository users;
    private final AccountService accounts;
    private final KitchenContents contents;
    private final SyncWriter writer;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    InviteCreated create(UUID userId, boolean canEdit) {
        var user = users.getLoggedIn(userId);
        KitchenService.requireEditor(user);
        var bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        var now = Instant.now();

        var invite = new KitchenInvite();
        invite.setToken(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
        invite.setKitchenId(user.getKitchenId());
        invite.setCreatedBy(userId);
        invite.setCreatedAt(now);
        invite.setExpiresAt(now.plus(LIFETIME));
        invite.setCanEdit(canEdit);
        entities.persist(invite);
        return new InviteCreated(invite.getToken(), invite.getExpiresAt(), canEdit);
    }

    @Transactional(readOnly = true)
    InviteInfo describe(String token) {
        var invite = valid(entities.find(KitchenInvite.class, token));
        var members = users.findByKitchenIdOrderByDisplayName(invite.getKitchenId()).stream().map(User::getDisplayName).toList();
        return new InviteInfo(members, invite.getExpiresAt(), invite.isCanEdit());
    }

    /** {@code bringMine}: what they had moves to the new kitchen; otherwise, and always for a reader, it waits in their archive. */
    void accept(UUID userId, String token, boolean bringMine) {
        writer.write(stamp -> {
            var invite = validToUse(token);
            var user = users.getLoggedIn(userId);
            var previous = user.getKitchenId();
            if (previous.equals(invite.getKitchenId())) {
                throw new ApiException(HttpStatus.CONFLICT, "AlreadyInKitchen");
            }
            if (users.countByKitchenId(previous) > 1) {
                throw new ApiException(HttpStatus.CONFLICT, "LeaveSharedKitchenFirst");
            }

            if (bringMine && invite.isCanEdit()) {
                contents.move(previous, invite.getKitchenId(), stamp);
            } else if (user.getArchiveKitchenId() != null) {
                contents.move(previous, user.getArchiveKitchenId(), stamp);
            } else if (!contents.summary(previous).holdsNothing()) {
                user.setArchiveKitchenId(previous);
            }

            user.setKitchenId(invite.getKitchenId());
            user.setCanEditKitchen(invite.isCanEdit());
            use(invite, userId, stamp.now());
            return null;
        });
    }

    /** Makes an account straight in the kitchen; its email counts as confirmed, someone they know sent the link. */
    @Transactional
    UUID register(String token, RegisterRequest request) {
        var invite = validToUse(token);
        if (users.findByNormalizedEmail(Emails.normalize(request.email())).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "EmailAlreadyRegistered");
        }
        var user = accounts.createIn(invite.getKitchenId(), request.email(), request.displayName(), request.password());
        user.setCanEditKitchen(invite.isCanEdit());
        use(invite, user.getId(), Instant.now());
        return user.getId();
    }

    /** Locks the invite until the transaction ends, so two people can't use the same link at once. */
    private KitchenInvite validToUse(String token) {
        return valid(entities.find(KitchenInvite.class, token, LockModeType.PESSIMISTIC_WRITE));
    }

    private static KitchenInvite valid(KitchenInvite invite) {
        if (invite == null || invite.getUsedAt() != null || !invite.getExpiresAt().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.GONE, "InviteExpired");
        }
        return invite;
    }

    private static void use(KitchenInvite invite, UUID userId, Instant now) {
        invite.setUsedAt(now);
        invite.setUsedBy(userId);
    }
}
