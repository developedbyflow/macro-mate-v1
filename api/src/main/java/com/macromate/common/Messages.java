package com.macromate.common;

import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Component;

/** The texts from messages*.properties, in the language of the current request. */
@Component
@RequiredArgsConstructor
public class Messages {
    private final MessageSource source;

    public String get(String key, Object... args) {
        return source.getMessage(key, args, LocaleContextHolder.getLocale());
    }
}
