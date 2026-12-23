package com.macromate.ai;

import static com.macromate.ai.PromptText.number;
import static com.macromate.ai.PromptText.row;

import com.macromate.common.Numbers;
import com.macromate.data.Food;
import com.macromate.data.FoodRepository;
import com.macromate.data.UserRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/** Finds what is on the plate in a photo: our foods where they match, the AI's own estimate for the rest. */
@Service
@RequiredArgsConstructor
class MealScanner {
    private final DeepSeek ai;
    private final UserRepository users;
    private final FoodRepository foods;

    private record Answer(List<Item> items, String note) {
        /** {@code food}: its index in the list we sent, or null. */
        record Item(
                Integer food, String name, Double grams, Double servedGrams,
                Double kcal, Double proteinG, Double carbsG, Double fatG, Double fiberG, Double sodiumMg) {

            double served() {
                return Objects.requireNonNullElse(servedGrams, grams);
            }
        }
    }

    MealScanResult scan(UUID userId, MealScanRequest request) {
        PromptText.requireImage(request.imageDataUrl());
        var usable = foods.findUsableIn(users.getLoggedIn(userId).getKitchenId());

        var answer = ai.ask(userId, AiPrompts.mealScan(), "Foods in the app's database:\n" + list(usable), request.imageDataUrl(), Answer.class);

        var seen = PromptText.each(answer.items())
                .filter(item -> item.grams() != null && item.grams() > 0)
                .collect(Collectors.partitioningBy(item -> item.food() != null && item.food() >= 0 && item.food() < usable.size()));
        var known = seen.get(true).stream()
                .collect(Collectors.groupingBy(Answer.Item::food, LinkedHashMap::new, Collectors.toList()))
                .entrySet().stream()
                .map(same -> new MealScanResult.Known(
                        usable.get(same.getKey()).getId(),
                        portion(same.getValue().stream().mapToDouble(Answer.Item::grams).sum()),
                        portion(same.getValue().stream().mapToDouble(Answer.Item::served).sum())))
                .toList();
        var estimated = seen.get(false).stream()
                .filter(item -> StringUtils.hasText(item.name()))
                .map(item -> new MealScanResult.Estimated(
                        item.name().strip(),
                        portion(item.served()),
                        Numbers.sane(item.kcal(), 5000),
                        Numbers.sane(item.proteinG(), 500),
                        Numbers.sane(item.carbsG(), 500),
                        Numbers.sane(item.fatG(), 500),
                        Numbers.sane(item.fiberG(), 200),
                        Numbers.sane(item.sodiumMg(), 20_000)))
                .toList();
        return new MealScanResult(known, estimated, PromptText.trimmed(answer.note()));
    }

    private static String list(List<Food> usable) {
        return IntStream.range(0, usable.size()).mapToObj(i -> {
            var f = usable.get(i);
            return row(i, PromptText.name(f), f.getNameEn(), f.getCategory(),
                    number(f.getKcal()), number(f.getProteinG()), number(f.getCarbsG()), number(f.getFatG()));
        }).collect(Collectors.joining("", "index|name|english name|category|kcal|proteinG|carbsG|fatG\n", ""));
    }

    private static double portion(double grams) {
        return Math.rint(Math.clamp(grams, 1, 3000));
    }
}
