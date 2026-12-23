package com.macromate.commands;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import org.springframework.boot.Banner;
import org.springframework.boot.builder.SpringApplicationBuilder;

/** Starts the program for one command instead of as a server. */
public final class CommandLine {
    private CommandLine() {}

    public static boolean isCommand(String[] args) {
        return ServerCommands.isCommand(args);
    }

    /** The exit code: 0 when it worked. */
    public static int run(Class<?> application, String[] args) {
        // Port -1: everything is there except the open port, which the running server already uses.
        try (var context = new SpringApplicationBuilder(application).bannerMode(Banner.Mode.OFF)
                .run("--server.port=-1", "--logging.level.root=warn")) {
            System.out.println(context.getBean(ServerCommands.class).run(args, CommandLine::readPassword));
            return 0;
        } catch (ServerCommands.Refused e) {
            System.err.println(e.getMessage());
            return 1;
        }
    }

    /** Typed without being shown, or piped in by a script. */
    private static String readPassword() {
        var console = System.console();
        if (console != null && console.isTerminal()) {
            return new String(console.readPassword("Parola (minim 10 caractere): "));
        }
        try {
            var line = new BufferedReader(new InputStreamReader(System.in)).readLine();
            return line == null ? "" : line;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
