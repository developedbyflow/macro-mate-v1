package com.macromate.email;

import lombok.extern.slf4j.Slf4j;

@Slf4j
class LogEmailSender implements EmailSender {

    @Override
    public void send(EmailMessage message) {
        log.warn("Email to {}: {}\n{}", message.to(), message.subject(), message.text());
    }
}
