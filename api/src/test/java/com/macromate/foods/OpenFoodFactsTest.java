package com.macromate.foods;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withTooManyRequests;

import com.macromate.common.ApiException;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

class OpenFoodFactsTest {
    private static final String CODE = "5941234567890";

    private final RestClient.Builder http = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(http).build();
    private final OpenFoodFacts openFoodFacts = new OpenFoodFacts(http, "MacroMate/test");

    private Optional<BarcodeProduct> findWhenTheyAnswer(ResponseCreator answer) {
        server.expect(requestTo("https://world.openfoodfacts.org/api/v2/product/5941234567890?fields=code%2Cproduct_name%2Cproduct_name_ro%2Cgeneric_name%2Cbrands%2Cnutriments"))
                .andExpect(header("User-Agent", "MacroMate/test"))
                .andRespond(answer);
        return openFoodFacts.find(CODE);
    }

    private BarcodeProduct product(String json) {
        return findWhenTheyAnswer(withSuccess("{\"status\": 1, \"product\": " + json + "}", MediaType.APPLICATION_JSON)).orElseThrow();
    }

    @Test
    void readsAProduct() {
        assertThat(product("""
                {"product_name": "Yogurt", "product_name_ro": " Iaurt ", "brands": "Zuzu, Albalact", "nutriments": {
                  "energy-kcal_100g": 61.25, "energy_100g": 999, "proteins_100g": "3.4", "carbohydrates_100g": 4, "fat_100g": 3.55,
                  "fiber_100g": 0, "sodium_100g": 0.05, "salt_100g": 9}}"""))
                .isEqualTo(new BarcodeProduct(CODE, "Iaurt", "Zuzu", new NutritionValues(61.2, 3.4, 4.0, 3.6, 0.0, 50.0)));
    }

    @Test
    void worksOutCaloriesFromKilojoulesAndSodiumFromSalt() {
        var values = product("""
                {"product_name_ro": " ", "generic_name": "Biscuiți", "nutriments": {"energy_100g": 2000, "salt_100g": 1.2}}""").values();
        assertThat(values.kcal()).isEqualTo(478.0);
        assertThat(values.sodiumMg()).isEqualTo(480.0);
    }

    @Test
    void whatIsMissingStaysUnknown() {
        assertThat(product("{\"nutriments\": {\"fat_100g\": \"\", \"fiber_100g\": \"NaN\", \"proteins_100g\": null}}"))
                .isEqualTo(new BarcodeProduct(CODE, null, null, new NutritionValues(null, null, null, null, null, null)));
        server.reset();
        assertThat(product("{}").values().kcal()).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"status\": 0}", "{\"status\": 1}", "{}", "[]"})
    void anAnswerWithoutAProductFindsNothing(String answer) {
        assertThat(findWhenTheyAnswer(withSuccess(answer, MediaType.APPLICATION_JSON))).isEmpty();
    }

    @Test
    void findsNothingWhenTheyDoNotKnowTheCode() {
        assertThat(findWhenTheyAnswer(withResourceNotFound())).isEmpty();
    }

    @Test
    void saysSoWhenTheirSiteDoesNotAnswer() {
        for (var answer : List.of(withServerError(), withTooManyRequests(), withException(new IOException("timeout")), withSuccess("<html>", MediaType.APPLICATION_JSON))) {
            server.reset();
            assertThatThrownBy(() -> findWhenTheyAnswer(answer)).isInstanceOf(ApiException.class).hasMessage("OpenFoodFactsUnreachable");
        }
    }
}
