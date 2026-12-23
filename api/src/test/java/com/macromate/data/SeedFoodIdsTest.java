package com.macromate.data;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class SeedFoodIdsTest {
    @Test
    void aStartingFoodHasTheSameIdAsInTheDotnetApi() {
        assertThat(SeedFoodIds.of("Afine")).isEqualTo(UUID.fromString("bcd7297c-978b-7f1b-5bf8-905fb1806811"));
    }
}
