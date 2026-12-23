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

/** Everyone is in exactly one kitchen, alone or with others. The owner is the only one who can remove members. */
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
                .map(member -> new KitchenInfo.Member(member.getId(), member.getDisplayName()))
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
            var kitchenId = users.getLoggedIn(ownerId).getKitchenId();
            if (users.findById(memberId).filter(member -> member.getKitchenId().equals(kitchenId)).isEmpty()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "MemberNotInKitchen");
            }
            if (!ownerId.equals(kitchen(kitchenId).getOwnerId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "OnlyOwnerCanRemove");
            }
            return leave(memberId, stamp);
        });
    }

    void restoreArchive(UUID userId) {
        writer.write(stamp -> {
            var user = users.getLoggedIn(userId);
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
        var heir = users.findFirstByKitchenIdAndIdNotOrderById(user.getKitchenId(), user.getId());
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
        var heir = users.findFirstByKitchenIdAndIdNotOrderById(shared.getId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "AloneInKitchen"));
        passOn(shared, user, heir);

        var own = new Kitchen();
        own.setId(UUID.randomUUID());
        own.setOwnerId(userId);
        own.setCreatedAt(stamp.now());
        entities.persist(own);
        contents.copy(shared.getId(), own.getId(), userId, stamp);
        user.setKitchenId(own.getId());
        return user.getArchiveKitchenId() != null;
    }

    private static void passOn(Kitchen kitchen, User from, User heir) {
        if (from.getId().equals(kitchen.getOwnerId())) {
            kitchen.setOwnerId(heir.getId());
        }
    }

    private Kitchen kitchen(UUID id) {
        return entities.find(Kitchen.class, id);
    }
}
