package com.macromate.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Clock;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
class RateLimitInterceptor implements HandlerInterceptor {
    private final FixedWindowLimiter auth;
    private final FixedWindowLimiter ai;

    RateLimitInterceptor(RateLimitProperties limits) {
        auth = new FixedWindowLimiter(limits.authPerMinute(), Duration.ofMinutes(1), Clock.systemUTC());
        ai = new FixedWindowLimiter(limits.aiPerTenMinutes(), Duration.ofMinutes(10), Clock.systemUTC());
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        var limited = handler instanceof HandlerMethod method ? method.getMethodAnnotation(RateLimited.class) : null;
        if (limited != null) {
            var wait = switch (limited.value()) {
                case AUTH -> auth.tryAcquire(request.getRemoteAddr());
                case AI -> ai.tryAcquire(request.getUserPrincipal().getName());
            };
            wait.ifPresent(RateLimitInterceptor::refuse);
        }
        return true;
    }

    private static void refuse(Duration wait) {
        var seconds = Math.ceilDiv(wait.toMillis(), 1000L);
        var minutes = Math.max(1, Math.ceilDiv(seconds, 60L));
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, Duration.ofSeconds(seconds), "TooManyRequests", String.valueOf(minutes));
    }
}
