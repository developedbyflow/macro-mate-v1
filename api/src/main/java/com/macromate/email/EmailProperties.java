package com.macromate.email;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** {@code publicUrl} is where the app runs, for the links in emails: https://example.com. */
@ConfigurationProperties("email")
public record EmailProperties(String from, String resendApiKey, String publicUrl) {}
