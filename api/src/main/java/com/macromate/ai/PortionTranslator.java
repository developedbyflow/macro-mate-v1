package com.macromate.ai;

import static com.macromate.ai.PromptText.trimmed;

import com.macromate.ai.PortionNames.PortionName;
import com.macromate.common.ApiException;
import com.macromate.data.FoodPortion;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * All the portions of a food in one short question. The name of the food tells what "small" or "mic" is about.
 * People may write a portion in either language, whatever the language of the app, so the AI also says which one it is.
 */
@Service
@RequiredArgsConstructor
class PortionTranslator {
    private static final int MAX_PORTIONS = 20;

    private final DeepSeek ai;

    private record Answer(List<Translation> names) {}

    private record Translation(String language, String translation) {
        static boolean isUsable(Translation t) {
            return t != null && ("ro".equals(t.language) || "en".equals(t.language)) && isName(trimmed(t.translation));
        }

        PortionName of(String written) {
            return "en".equals(language) ? new PortionName(trimmed(translation), written) : new PortionName(written, trimmed(translation));
        }
    }

    PortionNames translate(UUID userId, PortionNames request) {
        var portions = request.portions();
        if (portions == null || portions.isEmpty() || portions.size() > MAX_PORTIONS || trimmed(request.food()).length() > FoodNames.MAX_LENGTH
                || !portions.stream().allMatch(PortionTranslator::hasOneName)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PortionNamesNeeded");
        }
        var question = "Food: " + trimmed(request.food()) + "\n" + portions.stream().map(PortionTranslator::written).collect(Collectors.joining("\n"));

        var names = ai.askSimple(userId, AiPrompts.portionNames(), question, Answer.class).names();
        if (names == null || names.size() != portions.size() || !names.stream().allMatch(Translation::isUsable)) {
            throw DeepSeek.failed("AiEmptyAnswer");
        }
        return new PortionNames(request.food(), IntStream.range(0, names.size())
                .mapToObj(i -> names.get(i).of(written(portions.get(i))))
                .toList());
    }

    private static String written(PortionName portion) {
        return trimmed(portion.name()) + trimmed(portion.nameEn());
    }

    private static boolean hasOneName(PortionName portion) {
        return portion != null && isName(trimmed(portion.name())) != isName(trimmed(portion.nameEn()));
    }

    private static boolean isName(String text) {
        return !text.isEmpty() && text.length() <= FoodPortion.MAX_NAME_LENGTH;
    }
}
