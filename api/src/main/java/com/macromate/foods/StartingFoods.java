package com.macromate.foods;

import com.macromate.data.Food;
import com.macromate.data.FoodPortion;
import com.macromate.data.SeedFoodIds;
import com.macromate.sync.SyncWriter;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** The foods the general base starts with, from {@code seed/foods.json}. */
@Component
@RequiredArgsConstructor
public class StartingFoods {
    private record SeedFood(
            String name, String nameEn, String category,
            double kcal, double proteinG, double carbsG, double fatG, double fiberG, double sodiumMg,
            Double unitWeightG, String glycemicGrade, String reason, String reasonEn) {
        UUID id() {
            return SeedFoodIds.of(name);
        }
    }

    private final SyncWriter writer;
    private final EntityManager entities;
    private final JsonMapper json;

    /** Adds the ones missing and answers how many. */
    public int add(UUID createdBy) {
        List<SeedFood> foods;
        try (var file = new ClassPathResource("seed/foods.json").getInputStream()) {
            foods = json.readValue(file, new TypeReference<>() {});
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        var missing = foods.stream().filter(food -> entities.find(Food.class, food.id()) == null).toList();
        if (missing.isEmpty()) {
            return 0;
        }
        return writer.write(stamp -> {
            for (var seedFood : missing) {
                var food = new Food();
                food.setId(seedFood.id());
                food.setName(seedFood.name());
                food.setNameEn(seedFood.nameEn());
                food.setCategory(seedFood.category());
                food.setKcal(seedFood.kcal());
                food.setProteinG(seedFood.proteinG());
                food.setCarbsG(seedFood.carbsG());
                food.setFatG(seedFood.fatG());
                food.setFiberG(seedFood.fiberG());
                food.setSodiumMg(seedFood.sodiumMg());
                if (seedFood.unitWeightG() != null) {
                    food.setPortions(List.of(new FoodPortion(null, null, seedFood.unitWeightG())));
                }
                food.setGlycemicGrade(seedFood.glycemicGrade());
                food.setGradesReason(seedFood.reason());
                food.setGradesReasonEn(seedFood.reasonEn());
                food.setSource("manual");
                food.setCreatedBy(createdBy);
                food.setCreatedAt(stamp.now());
                food.setUpdatedAt(stamp.now());
                food.setVersion(stamp.version());
                entities.persist(food);
            }
            return missing.size();
        });
    }
}
