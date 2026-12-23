package com.macromate.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.Properties;
import org.junit.jupiter.api.Test;

class MessagesTest {
    @Test
    void everyMessageHasAnEnglishText() throws IOException {
        assertThat(keys("/messages.properties").stringPropertyNames())
                .isNotEmpty()
                .isEqualTo(keys("/messages_en.properties").stringPropertyNames());
    }

    private static Properties keys(String file) throws IOException {
        var properties = new Properties();
        try (var in = MessagesTest.class.getResourceAsStream(file)) {
            properties.load(in);
        }
        return properties;
    }
}
