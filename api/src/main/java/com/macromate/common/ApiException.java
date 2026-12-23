package com.macromate.common;

import java.time.Duration;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/** An error the user reads: {@code messageKey} is looked up in messages*.properties, in the request's language. */
@Getter
public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final String messageKey;
    private final transient Object[] args;
    private final Duration retryAfter;

    public ApiException(HttpStatus status, String messageKey, Object... args) {
        this(status, null, messageKey, args);
    }

    public ApiException(HttpStatus status, Duration retryAfter, String messageKey, Object... args) {
        super(messageKey);
        this.status = status;
        this.messageKey = messageKey;
        this.args = args;
        this.retryAfter = retryAfter;
    }
}
