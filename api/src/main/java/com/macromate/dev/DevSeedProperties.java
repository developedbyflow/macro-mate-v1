package com.macromate.dev;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("dev-seed")
record DevSeedProperties(String password, List<Account> users) {
    record Account(String email, String name) {}
}
