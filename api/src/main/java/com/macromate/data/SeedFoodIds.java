package com.macromate.data;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.UUID;

/** The id of a starting food, made from its Romanian name, the same as in the old .NET API. */
public final class SeedFoodIds {
    private SeedFoodIds() {}

    /** .NET reads a Guid's first three groups in little-endian order. */
    public static UUID of(String name) {
        try {
            var hash = MessageDigest.getInstance("MD5").digest(("macromate-seed:" + name).getBytes(StandardCharsets.UTF_8));
            var bytes = ByteBuffer.wrap(hash).order(ByteOrder.LITTLE_ENDIAN);
            var first = bytes.getInt() & 0xFFFFFFFFL;
            var second = bytes.getShort() & 0xFFFFL;
            var third = bytes.getShort() & 0xFFFFL;
            return new UUID(first << 32 | second << 16 | third, bytes.order(ByteOrder.BIG_ENDIAN).getLong());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
