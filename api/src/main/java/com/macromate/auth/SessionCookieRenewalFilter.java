package com.macromate.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.CookieSerializer.CookieValue;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Spring writes the cookie once, at login, so the browser would drop it after 90 days even for someone who opens
 * the app every day. This sends it again, at most once a week.
 */
@Component
@RequiredArgsConstructor
class SessionCookieRenewalFilter extends OncePerRequestFilter {
    private static final Duration EVERY = Duration.ofDays(7);
    static final String SENT_AT = "cookieSentAt";

    private final CookieSerializer cookies;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var session = request.getSession(false);
        if (session != null) {
            var sentAt = session.getAttribute(SENT_AT) instanceof Instant instant
                    ? instant
                    : Instant.ofEpochMilli(session.getCreationTime());
            if (sentAt.plus(EVERY).isBefore(Instant.now())) {
                cookies.writeCookieValue(new CookieValue(request, response, session.getId()));
                session.setAttribute(SENT_AT, Instant.now());
            }
        }
        chain.doFilter(request, response);
    }

    /** It runs inside Spring Security's chain; without this, Spring Boot would run it a second time, on its own. */
    @Configuration
    static class Registration {
        @Bean
        FilterRegistrationBean<SessionCookieRenewalFilter> renewalOnlyInTheSecurityChain(SessionCookieRenewalFilter filter) {
            var registration = new FilterRegistrationBean<>(filter);
            registration.setEnabled(false);
            return registration;
        }
    }
}
