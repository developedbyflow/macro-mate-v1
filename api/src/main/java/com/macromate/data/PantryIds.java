package com.macromate.data;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.UUID;

/** The id of a food in a kitchen's pantry, computed the same way in the app (web/src/lib/pantry.ts). */
public final class PantryIds {
    private PantryIds() {}

    public static UUID of(UUID kitchenId, UUID foodId) {
        try {
            var hash = MessageDigest.getInstance("SHA-256").digest((kitchenId + ":" + foodId).getBytes(StandardCharsets.UTF_8));
            var first16 = ByteBuffer.wrap(hash);
            return new UUID(first16.getLong(), first16.getLong());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
