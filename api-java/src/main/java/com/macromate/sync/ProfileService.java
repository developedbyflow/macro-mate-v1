package com.macromate.sync;

import com.macromate.data.UserProfile;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ProfileService {
    private final EntityManager entities;
    private final SyncWriter writer;

    /** The app expects everyone to have a profile, even an empty one. */
    public void ensureProfile(UUID userId) {
        if (entities.find(UserProfile.class, userId) != null) {
            return;
        }
        writer.write(stamp -> {
            if (entities.find(UserProfile.class, userId) == null) {
                var profile = new UserProfile();
                profile.setId(userId);
                profile.setUserId(userId);
                profile.setCreatedAt(stamp.now());
                profile.setUpdatedAt(stamp.now());
                profile.setVersion(stamp.version());
                entities.persist(profile);
            }
            return null;
        });
    }
}
