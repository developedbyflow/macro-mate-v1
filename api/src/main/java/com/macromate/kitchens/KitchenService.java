package com.macromate.kitchens;

import com.macromate.common.ApiException;
import com.macromate.data.Kitchen;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import com.macromate.sync.SyncStamp;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Everyone is in exactly one kitchen, alone or with others. The owner decides who can edit and who stays. */
@Service
@RequiredArgsConstructor
public class KitchenService {
    private final EntityManager entities;
    private final UserRepository users;
    private final KitchenContents contents;
    private final SyncWriter writer;

    @Transactional(readOnly = true)
    KitchenInfo describe(UUID userId) {
        var user = users.getLoggedIn(userId);
        var members = users.findByKitchenIdOrderByDisplayName(user.getKitchenId()).stream()
                .map(member -> new KitchenInfo.Member(member.getId(), member.getDisplayName(), member.isCanEditKitchen()))
                .toList();
        var archive = user.getArchiveKitchenId() == null ? null : contents.summary(user.getArchiveKitchenId());
        return new KitchenInfo(user.getKitchenId(), kitchen(user.getKitchenId()).getOwnerId(), members, archive);
    }

    /** Answers whether they have an archive they could now bring back. */
    boolean leave(UUID userId) {
        return writer.write(stamp -> leave(userId, stamp));
    }

    /** For the one removed it's the same as leaving: they keep a copy of everything. */
    void removeMember(UUID ownerId, UUID memberId) {
        if (ownerId.equals(memberId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CannotRemoveYourself");
        }
        writer.write(stamp -> {
            memberOf(ownerId, memberId, "OnlyOwnerCanRemove");
            deleteUnusedInvitesOf(memberId);
            return leave(memberId, stamp);
        });
    }

    void setCanEdit(UUID ownerId, UUID memberId, boolean canEdit) {
        if (ownerId.equals(memberId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OwnerAlwaysEdits");
        }
        writer.write(_ -> {
            memberOf(ownerId, memberId, "OnlyOwnerCanChangeRoles").setCanEditKitchen(canEdit);
            if (!canEdit) {
                deleteUnusedInvitesOf(memberId);
            }
            return null;
        });
    }

    void restoreArchive(UUID userId) {
        writer.write(stamp -> {
            var user = users.getLoggedIn(userId);
            requireEditor(user);
            if (user.getArchiveKitchenId() != null) {
                contents.move(user.getArchiveKitchenId(), user.getKitchenId(), stamp);
                user.setArchiveKitchenId(null);
            }
            return null;
        });
    }

    /**
     * For an account being deleted: its archive goes, and its kitchen too, unless others are in it. Always called
     * inside a {@code SyncWriter.write}.
     */
    public void forget(User user) {
        var heir = users.findFirstByKitchenIdAndIdNotOrderByCanEditKitchenDescIdAsc(user.getKitchenId(), user.getId());
        if (heir.isPresent()) {
            passOn(kitchen(user.getKitchenId()), user, heir.get());
        } else {
            contents.delete(user.getKitchenId());
        }
        if (user.getArchiveKitchenId() != null) {
            contents.delete(user.getArchiveKitchenId());
        }
    }

    private boolean leave(UUID userId, SyncStamp stamp) {
        var user = users.getLoggedIn(userId);
        var shared = kitchen(user.getKitchenId());
        var heir = users.findFirstByKitchenIdAndIdNotOrderByCanEditKitchenDescIdAsc(shared.getId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "AloneInKitchen"));
        passOn(shared, user, heir);

        var own = new Kitchen();
        own.setId(UUID.randomUUID());
        own.setOwnerId(userId);
        own.setCreatedAt(stamp.now());
        entities.persist(own);
        contents.copy(shared.getId(), own.getId(), userId, stamp);
        user.setKitchenId(own.getId());
        user.setCanEditKitchen(true);
        return user.getArchiveKitchenId() != null;
    }

    private static void passOn(Kitchen kitchen, User from, User heir) {
        if (from.getId().equals(kitchen.getOwnerId())) {
            kitchen.setOwnerId(heir.getId());
            heir.setCanEditKitchen(true);
        }
    }

    static void requireEditor(User user) {
        if (!user.isCanEditKitchen()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "KitchenReadOnly");
        }
    }

    /** Otherwise someone removed, or made a reader, could come back as an editor with a link of their own. */
    private void deleteUnusedInvitesOf(UUID memberId) {
        entities.createQuery("delete from KitchenInvite i where i.createdBy = :memberId and i.usedAt is null")
                .setParameter("memberId", memberId)
                .executeUpdate();
    }

    private User memberOf(UUID ownerId, UUID memberId, String notOwnerMessage) {
        var kitchenId = users.getLoggedIn(ownerId).getKitchenId();
        var member = users.findById(memberId)
                .filter(m -> m.getKitchenId().equals(kitchenId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MemberNotInKitchen"));
        if (!ownerId.equals(kitchen(kitchenId).getOwnerId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, notOwnerMessage);
        }
        return member;
    }

    private Kitchen kitchen(UUID id) {
        return entities.find(Kitchen.class, id);
    }
}
