package com.macromate.admin;

import static java.util.stream.Collectors.groupingBy;

import com.macromate.data.Food;
import com.macromate.data.FoodRepository;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import java.text.Collator;
import java.text.Normalizer;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/** Shows the admin what is missing from the general base: the foods several kitchens had to add themselves. */
@Service
@RequiredArgsConstructor
class FoodDemands {
    private static final int MAX_ROWS = 100;
    private static final Pattern ACCENTS = Pattern.compile("\\p{Mn}");
    private static final Pattern SPACES = Pattern.compile("\\s+", Pattern.UNICODE_CHARACTER_CLASS);

    private final FoodRepository foods;
    private final SyncWriter writer;
    private final EntityManager entities;

    List<FoodDemand> list() {
        var base = baseByKey();
        return foods.findAddedByKitchens().stream()
                .collect(groupingBy(FoodDemands::key))
                .entrySet().stream()
                .map(same -> describe(same.getValue(), base.containsKey(same.getKey())))
                .sorted(Comparator.comparing(FoodDemand::inBase)
                        .thenComparing(FoodDemand::kitchens, Comparator.reverseOrder())
                        .thenComparing(FoodDemand::name, Collator.getInstance(LocaleContextHolder.getLocale())))
                .limit(MAX_ROWS)
                .toList();
    }

    /** Copies the food; the kitchen keeps its own. If another admin was faster, answers with theirs. */
    PromotedFood promote(UUID foodId, UUID adminId) {
        return writer.write(stamp -> {
            var source = foods.findById(foodId)
                    .filter(food -> food.getKitchenId() != null && food.getDeletedAt() == null)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            var existing = baseByKey().get(key(source));
            if (existing != null) {
                return new PromotedFood(existing);
            }
            var food = new Food();
            BeanUtils.copyProperties(source, food);
            food.setId(UUID.randomUUID());
            food.setKitchenId(null);
            food.setCreatedBy(adminId);
            food.setCreatedAt(stamp.now());
            food.setUpdatedAt(stamp.now());
            food.setVersion(stamp.version());
            entities.persist(food);
            return new PromotedFood(food.getId());
        });
    }

    private static FoodDemand describe(List<Food> same, boolean inBase) {
        var latest = Collections.max(same, Comparator.comparing(Food::getUpdatedAt));
        var kitchens = (int) same.stream().map(Food::getKitchenId).distinct().count();
        return new FoodDemand(latest.getId(), latest.getName(), latest.getNameEn(), latest.getBrand(), latest.getBarcode(), latest.getCategory(), kitchens, inBase);
    }

    private Map<String, UUID> baseByKey() {
        var base = new HashMap<String, UUID>();
        for (var food : foods.findByKitchenIdIsNullAndDeletedAtIsNull()) {
            base.put(key(food), food.getId());
            base.put(nameKey(food), food.getId());
        }
        return base;
    }

    /** Two foods are the same if they have the same barcode or, without one, the same name. */
    private static String key(Food food) {
        return StringUtils.hasText(food.getBarcode()) ? "barcode:" + food.getBarcode() : nameKey(food);
    }

    private static String nameKey(Food food) {
        return "name:" + normalize(food.getName());
    }

    /** "  Brânză  TELEMEA" → "branza telemea". */
    static String normalize(String name) {
        var letters = ACCENTS.matcher(Normalizer.normalize(name.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)).replaceAll("");
        return SPACES.matcher(letters).replaceAll(" ").strip();
    }
}
