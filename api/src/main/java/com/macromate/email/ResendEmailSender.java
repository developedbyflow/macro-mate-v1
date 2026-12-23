package com.macromate.email;

import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

/** Sends through resend.com. */
class ResendEmailSender implements EmailSender {
    private record Body(String from, List<String> to, String subject, String text) {}

    private final RestClient http;
    private final String from;

    ResendEmailSender(RestClient.Builder http, EmailProperties properties) {
        this.http = http
                .baseUrl("https://api.resend.com")
                .defaultHeaders(headers -> headers.setBearerAuth(properties.resendApiKey()))
                .build();
        this.from = properties.from();
    }

    @Override
    public void send(EmailMessage message) {
        http.post().uri("/emails")
                .contentType(MediaType.APPLICATION_JSON)
                .body(new Body(from, List.of(message.to()), message.subject(), message.text()))
                .retrieve()
                .toBodilessEntity();
    }
}
