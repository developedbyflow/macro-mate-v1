package com.macromate.foods;

import com.macromate.common.ApiException;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
class BarcodeController {
    private static final Pattern BARCODE = Pattern.compile("[0-9]{6,32}");

    private final OpenFoodFacts openFoodFacts;

    @GetMapping("/api/barcode/{code}")
    BarcodeProduct find(@PathVariable String code) {
        if (!BARCODE.matcher(code).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "InvalidBarcode");
        }
        return openFoodFacts.find(code).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ProductNotFound"));
    }
}
