package com.macromate.foods;

import com.macromate.common.ApiException;
import com.macromate.common.Numbers;
import java.util.Optional;
import java.util.function.DoubleUnaryOperator;
import java.util.stream.Stream;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

/** The public database of packaged foods, openfoodfacts.org. People fill it in, so any field may be missing. */
@Slf4j
class OpenFoodFacts {
    private static final String FIELDS = "code,product_name,product_name_ro,generic_name,brands,nutriments";
    private static final double KJ_PER_KCAL = 4.184;
    /** Salt is 40% sodium: 1 g of salt has 400 mg. */
    private static final double SODIUM_MG_PER_SALT_G = 400;

    private final RestClient http;

    OpenFoodFacts(RestClient.Builder http, String userAgent) {
        this.http = http
                .baseUrl("https://world.openfoodfacts.org")
                .defaultHeader(HttpHeaders.USER_AGENT, userAgent)
                .build();
    }

    /** Empty when they don't have the product; an error when we couldn't find out. */
    Optional<BarcodeProduct> find(String barcode) {
        JsonNode answer;
        try {
            answer = http.get().uri("/api/v2/product/{barcode}?fields={fields}", barcode, FIELDS).retrieve().body(JsonNode.class);
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            log.warn("Open Food Facts didn't answer for {}: {}", barcode, e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "OpenFoodFactsUnreachable");
        }
        if (answer == null || answer.path("status").asInt(0) != 1 || !answer.path("product").isObject()) {
            return Optional.empty();
        }
        var product = answer.get("product");
        var name = Stream.of("product_name_ro", "product_name", "generic_name").flatMap(field -> text(product, field).stream()).findFirst();
        var brand = text(product, "brands").map(brands -> brands.split(",", 2)[0].trim());
        return Optional.of(new BarcodeProduct(barcode, name.orElse(null), brand.orElse(null), values(product.path("nutriments"))));
    }

    private static NutritionValues values(JsonNode nutriments) {
        var kcal = number(nutriments, "energy-kcal_100g", v -> v).or(() -> number(nutriments, "energy_100g", kj -> kj / KJ_PER_KCAL));
        var sodium = number(nutriments, "sodium_100g", g -> g * 1000).or(() -> number(nutriments, "salt_100g", g -> g * SODIUM_MG_PER_SALT_G));
        return new NutritionValues(
                oneDecimal(kcal),
                oneDecimal(number(nutriments, "proteins_100g", v -> v)),
                oneDecimal(number(nutriments, "carbohydrates_100g", v -> v)),
                oneDecimal(number(nutriments, "fat_100g", v -> v)),
                oneDecimal(number(nutriments, "fiber_100g", v -> v)),
                oneDecimal(sodium));
    }

    private static Optional<String> text(JsonNode node, String field) {
        var value = node.path(field);
        return value.isString() && !value.asString().isBlank() ? Optional.of(value.asString().trim()) : Optional.empty();
    }

    /** They send numbers both as numbers and as text. */
    private static Optional<Double> number(JsonNode node, String field, DoubleUnaryOperator convert) {
        var value = node.path(field).asDouble(Double.NaN);
        return Double.isFinite(value) ? Optional.of(convert.applyAsDouble(value)) : Optional.empty();
    }

    private static Double oneDecimal(Optional<Double> value) {
        return value.map(Numbers::oneDecimal).orElse(null);
    }
}
