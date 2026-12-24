package com.macromate.admin;

import static java.util.stream.Collectors.groupingBy;

import com.macromate.common.ApiException;
import com.macromate.data.Food;
import com.macromate.data.FoodRepository;
import com.macromate.data.User;
import com.macromate.sync.SyncStamp;
import com.macromate.sync.SyncWriter;
import com.macromate.sync.rows.FoodRow;
import com.macromate.sync.tables.FoodTable;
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
    private final FoodTable table;
    private final SyncWriter writer;
    private final EntityManager entities;

    List<FoodDemand> list() {
        var base = baseByKey();
        return foods.findAddedByKitchens().stream()
                .collect(groupingBy(FoodDemands::key))
                .entrySet().stream()
                .map(same -> describe(same.getValue(), base.containsKey(same.getKey())))
                .sorted(Comparator.comparing(FoodDemand::inBase)
                        .thenComparing(FoodDemand::proposed, Comparator.reverseOrder())
                        .thenComparing(FoodDemand::kitchens, Comparator.reverseOrder())
                        .thenComparing(FoodDemand::name, Collator.getInstance(LocaleContextHolder.getLocale())))
                .limit(MAX_ROWS)
                .toList();
    }

    /** A kitchen's food with all its values, for the admin to check before adding it to the base. */
    FoodRow find(UUID foodId) {
        return foods.findById(foodId)
                .filter(food -> food.getKitchenId() != null && food.getDeletedAt() == null)
                .filter(food -> !baseByKey().containsKey(key(food)))
                .map(table::toRow)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    /** Someone asks for a food of their kitchen to go into the base. Asking again, even after a no, changes nothing. */
    void propose(UUID foodId, UUID userId) {
        writer.write(stamp -> {
            var user = entities.find(User.class, userId);
            var food = foods.findById(foodId)
                    .filter(found -> user.getKitchenId().equals(found.getKitchenId()) && found.getDeletedAt() == null)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            if (!user.isCanEditKitchen()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "KitchenReadOnly");
            }
            if (food.getProposal() == null) {
                setProposal(food, Food.PROPOSED, stamp);
            }
            return null;
        });
    }

    /** The answer goes to everyone who proposed the same food. They keep it in their kitchens. */
    void reject(UUID foodId) {
        writer.write(stamp -> {
            var rejected = foods.findById(foodId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            foods.findAddedByKitchens().stream()
                    .filter(food -> isProposed(food) && key(food).equals(key(rejected)))
                    .forEach(food -> setProposal(food, Food.REJECTED, stamp));
            return null;
        });
    }

    /** The new version sends it to the phones. */
    private static void setProposal(Food food, String proposal, SyncStamp stamp) {
        food.setProposal(proposal);
        food.setUpdatedAt(stamp.now());
        food.setVersion(stamp.version());
    }

    private static boolean isProposed(Food food) {
        return Food.PROPOSED.equals(food.getProposal());
    }

    private static FoodDemand describe(List<Food> same, boolean inBase) {
        var latest = Collections.max(same, Comparator.comparing(Food::getUpdatedAt));
        var kitchens = (int) same.stream().map(Food::getKitchenId).distinct().count();
        return new FoodDemand(latest.getId(), latest.getName(), latest.getNameEn(), latest.getBrand(), latest.getBarcode(), latest.getCategory(), kitchens, same.stream().anyMatch(FoodDemands::isProposed), inBase);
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
