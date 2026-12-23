package com.macromate.common;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/** Counts requests per key in windows of fixed length, in memory: enough for one server. */
class FixedWindowLimiter {
    private static final int CLEAN_ABOVE = 10_000;

    private record Window(Instant end, int used) {}

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final int permits;
    private final Duration length;
    private final Clock clock;

    FixedWindowLimiter(int permits, Duration length, Clock clock) {
        this.permits = permits;
        this.length = length;
        this.clock = clock;
    }

    /** Empty when the request may pass, otherwise how long to wait. */
    Optional<Duration> tryAcquire(String key) {
        var now = clock.instant();
        if (windows.size() > CLEAN_ABOVE) {
            windows.values().removeIf(w -> !w.end().isAfter(now));
        }
        var window = windows.compute(key, (_, current) -> current == null || !current.end().isAfter(now)
                ? new Window(now.plus(length), 1)
                : new Window(current.end(), Math.min(current.used(), permits) + 1));
        return window.used() <= permits ? Optional.empty() : Optional.of(Duration.between(now, window.end()));
    }
}
