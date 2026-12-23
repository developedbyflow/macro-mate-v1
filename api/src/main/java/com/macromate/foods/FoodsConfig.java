package com.macromate.foods;

import com.macromate.common.HttpClients;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class FoodsConfig {

    @Bean
    OpenFoodFacts openFoodFacts(@Value("${open-food-facts.user-agent}") String userAgent) {
        return new OpenFoodFacts(HttpClients.answeringWithin(Duration.ofSeconds(10)), userAgent);
    }
}
