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

/** All the portions of a food in one short question. The name of the food tells what "small" or "mic" is about. */
@Service
@RequiredArgsConstructor
class PortionTranslator {
    private static final int MAX_PORTIONS = 20;

    private final DeepSeek ai;

    private record Answer(List<String> names) {}

    PortionNames translate(UUID userId, PortionNames request) {
        var portions = request.portions();
        if (portions == null || portions.isEmpty() || portions.size() > MAX_PORTIONS || trimmed(request.food()).length() > FoodNames.MAX_LENGTH
                || !portions.stream().allMatch(PortionTranslator::hasOneName)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PortionNamesNeeded");
        }
        var question = "Food: " + trimmed(request.food()) + "\n" + portions.stream()
                .map(portion -> isRomanian(portion) ? "Romanian: " + trimmed(portion.name()) : "English: " + trimmed(portion.nameEn()))
                .collect(Collectors.joining("\n"));

        var names = ai.askSimple(userId, AiPrompts.portionNames(), question, Answer.class).names();
        if (names == null || names.size() != portions.size() || !names.stream().allMatch(name -> isName(trimmed(name)))) {
            throw DeepSeek.failed("AiEmptyAnswer");
        }
        return new PortionNames(request.food(), IntStream.range(0, names.size())
                .mapToObj(i -> isRomanian(portions.get(i))
                        ? new PortionName(portions.get(i).name(), trimmed(names.get(i)))
                        : new PortionName(trimmed(names.get(i)), portions.get(i).nameEn()))
                .toList());
    }

    private static boolean isRomanian(PortionName portion) {
        return !trimmed(portion.name()).isEmpty();
    }

    private static boolean hasOneName(PortionName portion) {
        return portion != null && isName(trimmed(portion.name())) != isName(trimmed(portion.nameEn()));
    }

    private static boolean isName(String text) {
        return !text.isEmpty() && text.length() <= FoodPortion.MAX_NAME_LENGTH;
    }
}
