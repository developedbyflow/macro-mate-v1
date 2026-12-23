package com.macromate.auth;

import com.macromate.data.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import tools.jackson.databind.json.JsonMapper;

@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, SecurityContextRepository contexts, SessionCookieRenewalFilter renewal, UserRepository users, JsonMapper json) {
        return http
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/auth/login", "/api/auth/register", "/api/auth/confirm-account", "/api/auth/resend-confirmation", "/api/auth/demo",
                                "/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/confirm-email").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/invites/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/invites/*/register").permitAll()
                        .requestMatchers("/api/admin/**").access((login, _) -> new AuthorizationDecision(isAdmin(login.get(), users)))
                        .anyRequest().authenticated())
                .securityContext(context -> context.securityContextRepository(contexts))
                // The session cookie is SameSite=Lax: a browser doesn't send it with another site's POST, PUT or DELETE.
                .csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((_, response, _) -> writeProblem(response, HttpStatus.UNAUTHORIZED, json))
                        .accessDeniedHandler((_, response, _) -> writeProblem(response, HttpStatus.FORBIDDEN, json)))
                .addFilterAfter(renewal, AuthorizationFilter.class)
                .build();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    /** Logins go through {@link LoginService}; without this bean Spring would make up a user with a random password. */
    @Bean
    UserDetailsService noSpringUsers() {
        return username -> {
            throw new UsernameNotFoundException(username);
        };
    }

    /** Asked at every request, not kept in the session, so a role taken away stops working at once. */
    private static boolean isAdmin(Authentication login, UserRepository users) {
        return login != null && login.isAuthenticated() && !(login instanceof AnonymousAuthenticationToken)
                && users.isAdmin(UUID.fromString(login.getName()));
    }

    private static void writeProblem(HttpServletResponse response, HttpStatus status, JsonMapper json) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        json.writeValue(response.getOutputStream(), ProblemDetail.forStatus(status));
    }
}
