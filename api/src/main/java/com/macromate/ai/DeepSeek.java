package com.macromate.ai;

import com.macromate.common.ApiException;
import com.macromate.common.HttpClients;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The only way to the AI, so no question goes out without being counted. */
@Slf4j
@Component
class DeepSeek {
    /** It thinks for a while over a photo. */
    private static final Duration TIME_LIMIT = Duration.ofSeconds(120);

    private final DeepSeekProperties properties;
    private final AiQuota quota;
    private final JsonMapper json;
    private final RestClient http;

    DeepSeek(DeepSeekProperties properties, AiQuota quota, JsonMapper json) {
        this.properties = properties;
        this.quota = quota;
        this.json = json;
        this.http = HttpClients.answeringWithin(TIME_LIMIT).baseUrl(properties.baseUrl()).build();
    }

    boolean isConfigured() {
        return StringUtils.hasText(properties.apiKey());
    }

    /**
     * Never call it inside a transaction: it would keep a database connection busy until the answer comes.
     *
     * @param image as a data URL, or null
     * @param answerType a record with the JSON shape the prompt asks for; any field may still be null
     */
    <T> T ask(UUID userId, String prompt, String question, String image, Class<T> answerType) {
        return ask(userId, prompt, question, image, true, answerType);
    }

    /** For questions with a short, obvious answer: it doesn't think first, and thinking costs more than the answer. */
    <T> T askSimple(UUID userId, String prompt, String question, Class<T> answerType) {
        return ask(userId, prompt, question, null, false, answerType);
    }

    private <T> T ask(UUID userId, String prompt, String question, String image, boolean thinking, Class<T> answerType) {
        if (!isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AiNotConfigured");
        }
        quota.use(userId);

        var text = send(prompt, question, image, thinking).at("/choices/0/message/content").asString("");
        if (text.isBlank()) {
            throw failed("AiEmptyAnswer");
        }
        T answer;
        try {
            answer = json.readValue(text, answerType);
        } catch (JacksonException e) {
            log.warn("The AI answered with JSON of another shape: {}", e.getOriginalMessage());
            throw failed("AiInvalidJson");
        }
        if (answer == null) {
            throw failed("AiEmptyJson");
        }
        return answer;
    }

    private JsonNode send(String prompt, String question, String image, boolean thinking) {
        Object content = image == null ? question : List.of(
                Map.of("type", "text", "text", question),
                Map.of("type", "image_url", "image_url", Map.of("url", image, "detail", "high")));
        var body = new HashMap<String, Object>(Map.of(
                "model", properties.model(),
                "response_format", Map.of("type", "json_object"),
                "messages", List.of(Map.of("role", "system", "content", prompt), Map.of("role", "user", "content", content))));
        if (!thinking) {
            body.put("thinking", Map.of("type", "disabled"));
        }
        try {
            var answer = http.post().uri("/chat/completions")
                    .headers(headers -> headers.setBearerAuth(properties.apiKey()))
                    .body(body)
                    .retrieve().body(JsonNode.class);
            if (answer == null) {
                return json.nullNode();
            }
            log.info("DeepSeek used {} tokens for the question and {} for the answer", answer.at("/usage/prompt_tokens").asInt(0), answer.at("/usage/completion_tokens").asInt(0));
            return answer;
        } catch (RestClientResponseException e) {
            log.warn("DeepSeek answered {}", e.getStatusCode());
            throw failed("AiFailedStatus", String.valueOf(e.getStatusCode().value()));
        } catch (RestClientException e) {
            log.warn("DeepSeek didn't answer: {}", e.getMessage());
            throw failed("AiUnreachable");
        }
    }

    static ApiException failed(String messageKey, Object... args) {
        return new ApiException(HttpStatus.BAD_GATEWAY, messageKey, args);
    }
}
