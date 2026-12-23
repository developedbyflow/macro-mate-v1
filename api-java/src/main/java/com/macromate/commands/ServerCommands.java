package com.macromate.commands;

import com.macromate.auth.AccountService;
import com.macromate.auth.AdminRole;
import com.macromate.auth.Emails;
import com.macromate.common.ApiException;
import com.macromate.common.Messages;
import com.macromate.data.User;
import com.macromate.data.UserRepository;
import com.macromate.foods.StartingFoods;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Component;

/** What is done from the server's terminal, before there's an admin to do it in the app. */
@Component
@RequiredArgsConstructor
public class ServerCommands {
    private static final Set<String> NAMES = Set.of("create-user", "set-role", "seed-foods");

    private final AccountService accounts;
    private final AdminRole admins;
    private final StartingFoods foods;
    private final UserRepository users;
    private final Messages messages;

    /** The message says what to do instead. */
    static class Refused extends RuntimeException {
        Refused(String message) {
            super(message);
        }
    }

    static boolean isCommand(String[] args) {
        return args.length > 0 && NAMES.contains(args[0]);
    }

    /** Answers with what to print. */
    String run(String[] args, Supplier<String> password) {
        LocaleContextHolder.setLocale(Locale.of("ro"));
        var options = options(args);
        try {
            return switch (args[0]) {
                case "create-user" -> createUser(options, password);
                case "set-role" -> setRole(options);
                case "seed-foods" -> seedFoods(options);
                default -> throw new Refused("Nu există comanda " + args[0] + ".");
            };
        } catch (ApiException e) {
            throw new Refused(messages.get(e.getMessageKey(), e.getArgs()));
        }
    }

    private String createUser(Map<String, String> options, Supplier<String> password) {
        var usage = "create-user --email adresa@exemplu.ro --name Nume";
        var email = required(options, "email", usage);
        var name = required(options, "name", usage);
        accounts.create(email, name, password.get());
        return "Contul " + email + " a fost creat.";
    }

    private String setRole(Map<String, String> options) {
        var usage = "set-role --email adresa@exemplu.ro --role admin|user";
        var user = user(required(options, "email", usage));
        var role = required(options, "role", usage);
        switch (role) {
            case "admin" -> admins.give(user.getId());
            case "user" -> admins.take(user.getId());
            default -> throw new Refused("Folosire: " + usage);
        }
        return "Contul " + user.getEmail() + " are acum rolul " + role + ".";
    }

    private String seedFoods(Map<String, String> options) {
        var author = user(required(options, "as", "seed-foods --as adresa@exemplu.ro"));
        return "Am adăugat " + foods.add(author.getId()) + " alimente.";
    }

    private User user(String email) {
        return users.findByNormalizedEmail(Emails.normalize(email)).orElseThrow(() -> new Refused("Nu există contul " + email + "."));
    }

    private static String required(Map<String, String> options, String name, String usage) {
        var value = options.get(name);
        if (value == null) {
            throw new Refused("Folosire: " + usage);
        }
        return value;
    }

    /** {@code --email a@b.ro --name Ana} */
    private static Map<String, String> options(String[] args) {
        var options = new HashMap<String, String>();
        for (var i = 1; i < args.length - 1; i++) {
            if (args[i].startsWith("--")) {
                options.put(args[i].substring(2), args[++i]);
            }
        }
        return options;
    }
}
