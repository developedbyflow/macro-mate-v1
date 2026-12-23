package com.macromate.email;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

class ResendEmailSenderTest {
    private final RestClient.Builder http = RestClient.builder();
    private final MockRestServiceServer resend = MockRestServiceServer.bindTo(http).build();
    private final EmailSender sender = new ResendEmailSender(http, new EmailProperties("MacroMate <noi@example.com>", "test-key", ""));
    private final EmailMessage message = new EmailMessage("ana@example.com", "Confirmă", "Salut, Ana!");

    @Test
    void sendsTheMessageTheWayResendExpectsIt() {
        resend.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-key"))
                .andExpect(content().json("""
                        {"from": "MacroMate <noi@example.com>", "to": ["ana@example.com"], "subject": "Confirmă", "text": "Salut, Ana!"}"""))
                .andRespond(withSuccess());

        sender.send(message);

        resend.verify();
    }

    @Test
    void aRefusedMessageIsAnError() {
        resend.expect(requestTo("https://api.resend.com/emails")).andRespond(withServerError());
        assertThatThrownBy(() -> sender.send(message)).isInstanceOf(RestClientException.class);
    }
}
