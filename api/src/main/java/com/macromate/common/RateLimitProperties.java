package com.macromate.common;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("rate-limits")
public record RateLimitProperties(
        int authPerMinute, int demoMaxActive, int aiPerTenMinutes, int aiPerUserPerDay, int aiPerDemoPerDay, int aiTotalPerDay) {}
