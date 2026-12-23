package com.macromate.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("deepseek")
record DeepSeekProperties(String apiKey, String baseUrl, String model) {}
