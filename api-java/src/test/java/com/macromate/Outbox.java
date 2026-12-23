package com.macromate;

import com.macromate.email.EmailMessage;
import com.macromate.email.EmailSender;
import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Pattern;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

/** Keeps the emails the API would have sent. */
public class Outbox implements EmailSender {
    private static final Pattern LINK = Pattern.compile("https?://\\S+");

    private final List<EmailMessage> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(EmailMessage message) {
        sent.add(message);
    }

    public List<EmailMessage> to(String email) {
        return sent.stream().filter(message -> message.to().equals(email)).toList();
    }

    public URI linkFor(String email) {
        var link = LINK.matcher(to(email).getLast().text());
        if (!link.find()) {
            throw new AssertionError("No link in the email");
        }
        return URI.create(link.group());
    }

    /** What the app reads from the last link's address. */
    public Map<String, String> paramsFor(String email) {
        var params = new HashMap<String, String>();
        UriComponentsBuilder.fromUri(linkFor(email)).build().getQueryParams().toSingleValueMap()
                .forEach((name, value) -> params.put(name, UriUtils.decode(value, "UTF-8")));
        return params;
    }
}
