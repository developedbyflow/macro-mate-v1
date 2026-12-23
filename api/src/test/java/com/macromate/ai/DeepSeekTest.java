package com.macromate.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class DeepSeekTest {

    @Test
    void withoutAKeyNothingIsAskedOrCounted() {
        var ai = new DeepSeek(new DeepSeekProperties(" ", "http://localhost:1", "model"), null, new JsonMapper());
        assertThat(ai.isConfigured()).isFalse();
        assertThatThrownBy(() -> ai.ask(UUID.randomUUID(), "prompt", "question", null, Object.class)).hasMessage("AiNotConfigured");
    }
}
