package com.macromate.dev;

import com.macromate.auth.AccountService;
import com.macromate.auth.AdminRole;
import com.macromate.auth.Emails;
import com.macromate.data.UserRepository;
import com.macromate.foods.StartingFoods;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** On a laptop: the test accounts, the first of them an admin, and the starting foods. Adds only what's missing. */
@Component
@Profile("dev")
@RequiredArgsConstructor
class DevSeed implements ApplicationRunner {
    private final DevSeedProperties seed;
    private final AccountService accounts;
    private final UserRepository users;
    private final AdminRole admins;
    private final StartingFoods foods;

    @Override
    public void run(ApplicationArguments args) {
        if (seed.users() == null || seed.users().isEmpty()) {
            return;
        }
        var ids = seed.users().stream()
                .map(account -> users.findByNormalizedEmail(Emails.normalize(account.email()))
                        .orElseGet(() -> accounts.create(account.email(), account.name(), seed.password()))
                        .getId())
                .toList();
        admins.give(ids.getFirst());
        foods.add(ids.getFirst());
    }
}
