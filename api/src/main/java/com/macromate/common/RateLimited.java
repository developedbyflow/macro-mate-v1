package com.macromate.common;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Refuses requests that come too often. Endpoints with the same limit are counted together. */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RateLimited {
    Limit value() default Limit.AUTH;

    enum Limit {
        /** {@code rate-limits.auth-per-minute} from one address. */
        AUTH,
        /** {@code rate-limits.ai-per-ten-minutes} from one account. */
        AI
    }
}
