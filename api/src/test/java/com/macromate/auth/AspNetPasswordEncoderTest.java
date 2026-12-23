package com.macromate.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class AspNetPasswordEncoderTest {
    /** Written by the .NET API for the test accounts' password. */
    private static final String FROM_DOTNET = "AQAAAAIAAYagAAAAEA6VIkjwVys4UU3/B9jERfhGUs/0PDaWypzmv0kz+kTON80pI5BeunMBe+LCvhBb2w==";

    private final AspNetPasswordEncoder encoder = new AspNetPasswordEncoder();

    @Test
    void readsAPasswordSavedByTheDotnetApi() {
        assertThat(encoder.matches("macromate-dev-2026", FROM_DOTNET)).isTrue();
        assertThat(encoder.matches("macromate-dev-2027", FROM_DOTNET)).isFalse();
    }

    @Test
    void readsItsOwnPasswordsDiacriticsIncluded() {
        var encoded = encoder.encode("parolă-știută-🔑");
        assertThat(encoder.matches("parolă-știută-🔑", encoded)).isTrue();
        assertThat(encoder.matches("parola-stiuta-🔑", encoded)).isFalse();
    }

    @Test
    void refusesWhatIsntAPasswordHash() {
        for (var broken : new String[] {null, "", "nu e base64!", "AAAA", "AQAAAAIAAYagAAAAEA=="}) {
            assertThat(encoder.matches("orice", broken)).isFalse();
        }
    }
}
