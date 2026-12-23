package com.macromate.foods;

import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class BarcodeTest extends ApiTest {

    @ParameterizedTest
    @ValueSource(strings = {"12345", "123456789012345678901234567890123", "12345a", "%D9%A1%D9%A2%D9%A3%D9%A4%D9%A5%D9%A6"})
    void aBarcodeHasBetween6And32Digits(String code) {
        var response = newUser("Ana").speaking("en").get("/api/barcode/" + code);
        assertThat(response.status()).isEqualTo(400);
        assertThat(response.detail()).isEqualTo("A barcode has only digits, between 6 and 32.");
    }

    @Test
    void aBarcodeNeedsALogin() {
        assertThat(guest().get("/api/barcode/5941234567890").status()).isEqualTo(401);
    }
}
