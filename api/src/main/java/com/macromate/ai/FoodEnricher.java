package com.macromate.ai;

import static com.macromate.ai.PromptText.number;
import static com.macromate.ai.PromptText.trimmed;

import com.macromate.common.ApiException;
import com.macromate.common.Numbers;
import com.macromate.data.FoodCategories;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/** Fills in what is missing about a food, from its name or a photo of the label. What the person typed stays. */
@Service
@RequiredArgsConstructor
class FoodEnricher {
    private static final List<String> GRADES = List.of("A", "B", "C");

    private final DeepSeek ai;

    private record Answer(
            String name, String nameEn,
            Double kcal, Double proteinG, Double carbsG, Double fatG, Double fiberG, Double sodiumMg,
            List<String> fromLabel, String category, Boolean cooked, String glycemicGrade, String reason, String reasonEn) {}

    FoodEnrichResponse enrich(UUID userId, FoodEnrichRequest food) {
        var label = food.labelImageDataUrl();
        if (!StringUtils.hasText(food.name()) && !StringUtils.hasText(food.nameEn()) && label == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FoodNameOrPhotoRequired");
        }
        if (label != null) {
            PromptText.requireImage(label);
        }

        var answer = ai.ask(userId, AiPrompts.foodEnrich(), question(food), label, Answer.class);

        var given = food.values();
        var values = new Values(Objects.requireNonNullElse(answer.fromLabel(), List.of()), new ArrayList<>());
        var grade = trimmed(answer.glycemicGrade()).toUpperCase(Locale.ROOT);
        return new FoodEnrichResponse(
                StringUtils.hasText(food.name()) ? food.name().strip() : trimmed(answer.name()),
                StringUtils.hasText(food.nameEn()) ? food.nameEn().strip() : trimmed(answer.nameEn()),
                values.pick("kcal", given.kcal(), answer.kcal(), 900),
                values.pick("proteinG", given.proteinG(), answer.proteinG(), 100),
                values.pick("carbsG", given.carbsG(), answer.carbsG(), 100),
                values.pick("fatG", given.fatG(), answer.fatG(), 100),
                values.pick("fiberG", given.fiberG(), answer.fiberG(), 100),
                values.pick("sodiumMg", given.sodiumMg(), answer.sodiumMg(), 40_000),
                values.estimated(),
                FoodCategories.isValid(answer.category()) ? answer.category() : "",
                Objects.requireNonNullElse(food.cooked(), Boolean.TRUE.equals(answer.cooked())),
                GRADES.contains(grade) ? grade : "B",
                trimmed(answer.reason()),
                trimmed(answer.reasonEn()));
    }

    private static String question(FoodEnrichRequest food) {
        var v = food.values();
        return """
                Romanian name: %s
                English name: %s
                Brand: %s
                Description: %s
                State: %s
                Known values per 100 g (null = missing):
                kcal=%s, proteinG=%s, carbsG=%s, fatG=%s, fiberG=%s, sodiumMg=%s
                %s
                """.formatted(
                StringUtils.hasText(food.name()) ? food.name().strip() : "(unknown)",
                StringUtils.hasText(food.nameEn()) ? food.nameEn().strip() : "(unknown)",
                Objects.requireNonNullElse(food.brand(), "(unknown)"),
                StringUtils.hasText(food.description()) ? food.description().strip() : "(unknown)",
                food.cooked() == null ? "(unknown)" : food.cooked() ? "cooked" : "raw or dry",
                number(v.kcal()), number(v.proteinG()), number(v.carbsG()), number(v.fatG()), number(v.fiberG()), number(v.sodiumMg()),
                food.labelImageDataUrl() == null ? "No label photo." : "The nutrition label photo is attached.");
    }

    /** Remembers which values are neither typed nor read from the label. */
    private record Values(List<String> fromLabel, List<String> estimated) {
        double pick(String field, Double given, Double fromAi, double max) {
            if (given != null) {
                return given;
            }
            if (!fromLabel.contains(field)) {
                estimated.add(field);
            }
            return Numbers.sane(fromAi, max);
        }
    }
}
