package com.macromate.email;

import com.macromate.common.HttpClients;
import java.time.Duration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

@Configuration
class EmailConfig {

    /** Without a Resend key, emails are only written in the log. */
    @Bean
    EmailSender emailSender(EmailProperties properties) {
        return StringUtils.hasText(properties.resendApiKey())
                ? new ResendEmailSender(HttpClients.answeringWithin(Duration.ofSeconds(10)), properties)
                : new LogEmailSender();
    }
}
