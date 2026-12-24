package com.macromate.ai;

import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Translates only the name, with a much shorter question than {@link FoodEnricher}. */
@Service
@RequiredArgsConstructor
class FoodNameTranslator {
    /** As long as the column. */
    private static final int MAX_LENGTH = 200;

    private final DeepSeek ai;

    private record Answer(String name) {}

    FoodNames translate(UUID userId, FoodNames names) {
        var romanian = trimmed(names.name());
        var english = trimmed(names.nameEn());
        if (romanian.isEmpty() && english.isEmpty() || romanian.length() > MAX_LENGTH || english.length() > MAX_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FoodNameToTranslate");
        }
        if (romanian.isEmpty()) {
            romanian = ask(userId, "English", "Romanian", english);
        } else if (english.isEmpty()) {
            english = ask(userId, "Romanian", "English", romanian);
        }
        return new FoodNames(romanian, english);
    }

    private String ask(UUID userId, String from, String to, String name) {
        var answer = trimmed(ai.askSimple(userId, AiPrompts.foodName(from, to), name, Answer.class).name());
        if (answer.isEmpty() || answer.length() > MAX_LENGTH) {
            throw DeepSeek.failed("AiEmptyAnswer");
        }
        return answer;
    }
}
