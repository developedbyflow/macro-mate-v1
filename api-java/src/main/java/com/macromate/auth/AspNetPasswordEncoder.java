package com.macromate.auth;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Reads and writes passwords in ASP.NET Core Identity's format (V3), so the existing accounts keep their password
 * and both APIs can use the same users. The bytes, in base64: 0x01, the hash function, the iterations and the
 * salt's length (4 bytes each), the salt, the hash.
 */
@Component
class AspNetPasswordEncoder implements PasswordEncoder {
    private static final byte VERSION_3 = 1;
    private static final int HEADER = 13;
    private static final int SHA512 = 2;
    private static final int ITERATIONS = 100_000;
    private static final int SALT_BYTES = 16;
    private static final int HASH_BYTES = 32;

    private final SecureRandom random = new SecureRandom();

    @Override
    public String encode(CharSequence password) {
        var salt = new byte[SALT_BYTES];
        random.nextBytes(salt);
        var hash = pbkdf2(password, salt, ITERATIONS, HASH_BYTES, SHA512);
        var bytes = ByteBuffer.allocate(HEADER + SALT_BYTES + HASH_BYTES)
                .put(VERSION_3).putInt(SHA512).putInt(ITERATIONS).putInt(SALT_BYTES).put(salt).put(hash);
        return Base64.getEncoder().encodeToString(bytes.array());
    }

    @Override
    public boolean matches(CharSequence password, String encoded) {
        if (password == null || password.isEmpty() || encoded == null) {
            return false;
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException e) {
            return false;
        }
        if (bytes.length <= HEADER || bytes[0] != VERSION_3) {
            return false;
        }
        var buffer = ByteBuffer.wrap(bytes, 1, bytes.length - 1);
        var function = buffer.getInt();
        var iterations = buffer.getInt();
        var saltLength = buffer.getInt();
        if (iterations < 1 || saltLength < 1 || saltLength >= buffer.remaining()) {
            return false;
        }
        var salt = new byte[saltLength];
        buffer.get(salt);
        var expected = new byte[buffer.remaining()];
        buffer.get(expected);
        return MessageDigest.isEqual(expected, pbkdf2(password, salt, iterations, expected.length, function));
    }

    private static byte[] pbkdf2(CharSequence password, byte[] salt, int iterations, int length, int function) {
        var algorithm = switch (function) {
            case 0 -> "PBKDF2WithHmacSHA1";
            case 1 -> "PBKDF2WithHmacSHA256";
            case SHA512 -> "PBKDF2WithHmacSHA512";
            default -> throw new IllegalArgumentException("Unknown hash function " + function);
        };
        var spec = new PBEKeySpec(password.toString().toCharArray(), salt, iterations, length * 8);
        try {
            return SecretKeyFactory.getInstance(algorithm).generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        } finally {
            spec.clearPassword();
        }
    }
}
