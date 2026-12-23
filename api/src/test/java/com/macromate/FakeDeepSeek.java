package com.macromate;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Stands in for DeepSeek: gives the answer a test prepared and remembers the question. */
public class FakeDeepSeek implements AutoCloseable {
    private static final JsonMapper JSON = new JsonMapper();

    private final HttpServer server;
    private final AtomicInteger questions = new AtomicInteger();
    private volatile int status;
    private volatile String body;
    private volatile JsonNode lastQuestion;
    private volatile String lastKey;

    FakeDeepSeek() {
        try {
            server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.createContext("/chat/completions", this::reply);
        server.start();
    }

    private void reply(HttpExchange exchange) throws IOException {
        try (exchange) {
            questions.incrementAndGet();
            lastQuestion = JSON.readTree(exchange.getRequestBody());
            lastKey = exchange.getRequestHeaders().getFirst("Authorization");
            if (body == null) {
                return;
            }
            var bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
        }
    }

    String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    /** What the model writes; it should be JSON, but it isn't always. */
    public void answers(String content) {
        answersRaw(200, JSON.writeValueAsString(Map.of("choices", List.of(Map.of("message", Map.of("content", content))))));
    }

    public void answersRaw(int status, String body) {
        this.status = status;
        this.body = body;
    }

    /** Takes the question and closes the connection. */
    public void hangsUp() {
        body = null;
    }

    public int questions() {
        return questions.get();
    }

    public JsonNode lastQuestion() {
        return lastQuestion;
    }

    public String lastKey() {
        return lastKey;
    }

    public String lastPrompt() {
        return lastQuestion.at("/messages/0/content").asString();
    }

    /** The text of the question, with or without a photo beside it. */
    public String lastText() {
        var content = lastQuestion.at("/messages/1/content");
        return content.isString() ? content.asString() : content.at("/0/text").asString();
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
