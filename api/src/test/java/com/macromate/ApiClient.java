package com.macromate;

import java.io.IOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublisher;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandler;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Talks to the API like the app does, keeping its cookies. */
public class ApiClient {
    private static final JsonMapper JSON = new JsonMapper();
    private static final AtomicInteger ADDRESSES = new AtomicInteger();

    public record Response(int status, HttpHeaders headers, JsonNode body) {
        public String detail() {
            return body.path("detail").asString();
        }
    }

    private final String baseUrl;
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
    private final String address = "203.0.113." + (ADDRESSES.getAndIncrement() % 250 + 1);
    private String language;

    ApiClient(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public ApiClient speaking(String language) {
        this.language = language;
        return this;
    }

    public Response get(String path) {
        return send("GET", path, null);
    }

    public Response post(String path, Object body) {
        return send("POST", path, body);
    }

    public Response put(String path, Object body) {
        return send("PUT", path, body);
    }

    public JsonNode pull(long since) {
        var response = get("/api/sync?since=" + since);
        if (response.status() != 200) {
            throw new AssertionError("Pull answered " + response.status());
        }
        return response.body();
    }

    /** The changes the server refused: id → reason. */
    public Map<UUID, String> push(Object... changes) {
        var response = post("/api/sync", Map.of("changes", List.of(changes)));
        if (response.status() != 200) {
            throw new AssertionError("Push answered " + response.status());
        }
        return StreamSupport.stream(response.body().get("rejected").spliterator(), false)
                .collect(Collectors.toMap(r -> UUID.fromString(r.get("id").asString()), r -> r.get("reason").asString()));
    }

    public static Object upsert(String table, UUID id, Map<String, ?> data) {
        return Map.of("table", table, "op", "upsert", "id", id, "data", data);
    }

    public static Object delete(String table, UUID id) {
        return Map.of("table", table, "op", "delete", "id", id);
    }

    /** For what isn't JSON. */
    public <T> HttpResponse<T> send(String method, String path, String contentType, BodyPublisher body, BodyHandler<T> answer) {
        return send(request(path).header("Content-Type", contentType).method(method, body), answer);
    }

    private HttpRequest.Builder request(String path) {
        var request = HttpRequest.newBuilder(URI.create(baseUrl + path)).header("X-Forwarded-For", address);
        return language == null ? request : request.header("Accept-Language", language);
    }

    private Response send(String method, String path, Object body) {
        var request = request(path);
        if (body == null) {
            request.method(method, HttpRequest.BodyPublishers.noBody());
        } else {
            request.header("Content-Type", "application/json").method(method, HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        }
        var response = send(request, BodyHandlers.ofString());
        return new Response(response.statusCode(), response.headers(), JSON.readTree(response.body().isEmpty() ? "{}" : response.body()));
    }

    private <T> HttpResponse<T> send(HttpRequest.Builder request, BodyHandler<T> answer) {
        try {
            return http.send(request.build(), answer);
        } catch (IOException e) {
            throw new AssertionError(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AssertionError(e);
        }
    }
}
