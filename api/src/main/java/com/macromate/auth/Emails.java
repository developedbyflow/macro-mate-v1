package com.macromate.auth;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

public final class Emails {
    private static final int MAX_LENGTH = 256;
    /** What ASP.NET Core Identity accepts: one @, not first or last, and only these characters. */
    private static final Pattern VALID = Pattern.compile("[A-Za-z0-9._+-]+@[A-Za-z0-9._+-]+");

    private Emails() {}

    public static boolean isValid(String email) {
        return email.length() <= MAX_LENGTH && VALID.matcher(email).matches();
    }

    /** The form accounts are looked up by, the same as the one ASP.NET Core Identity stores. */
    public static String normalize(String email) {
        return Normalizer.normalize(email, Normalizer.Form.NFC).toUpperCase(Locale.ROOT);
    }
}
