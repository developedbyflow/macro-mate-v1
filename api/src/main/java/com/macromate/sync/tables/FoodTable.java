package com.macromate.sync.tables;

import com.macromate.data.Food;
import com.macromate.data.FoodCategories;
import com.macromate.data.FoodPortion;
import com.macromate.sync.SyncActor;
import com.macromate.sync.rows.FoodRow;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

@Component
public class FoodTable extends SyncTable<Food, FoodRow> {
    private static final Set<String> GRADES = Set.of("A", "B", "C");
    private static final Set<String> COUNTRIES = Set.of(Locale.getISOCountries());

    FoodTable() {
        super(Food.class, FoodRow.class);
    }

    @Override
    protected String validate(FoodRow row) {
        if (row.name().isBlank()) return "name-required";
        if (!FoodCategories.isValid(row.category())) return "invalid-category";
        if (!inRange(row.kcal(), 0, 900)) return "invalid-kcal";
        if (!Stream.of(row.proteinG(), row.carbsG(), row.fatG(), row.fiberG()).allMatch(grams -> inRange(grams, 0, 100))) return "invalid-macros";
        if (!inRange(row.sodiumMg(), 0, 40000)) return "invalid-sodium";
        if (row.portions() != null && (row.portions().size() > 20 || !row.portions().stream().allMatch(FoodTable::isValid))) return "invalid-portion";
        if (row.glycemicGrade() != null && !GRADES.contains(row.glycemicGrade())) return "invalid-glycemic-grade";
        if (row.country() != null && !COUNTRIES.contains(row.country())) return "invalid-country";
        if (row.description() != null && row.description().length() > 500) return "description-too-long";
        return null;
    }

    private static boolean isValid(FoodRow.Portion portion) {
        return inRange(portion.grams(), 0.1, 5000)
                && Stream.of(portion.name(), portion.nameEn()).allMatch(name -> name == null || name.length() <= FoodPortion.MAX_NAME_LENGTH);
    }

    @Override
    protected void copy(FoodRow row, Food e) {
        e.setName(row.name());
        e.setNameEn(row.nameEn());
        e.setBrand(row.brand());
        e.setDescription(row.description());
        e.setBarcode(row.barcode());
        e.setCountry(row.country());
        e.setCategory(row.category());
        e.setCooked(row.cooked());
        e.setKcal(row.kcal());
        e.setProteinG(row.proteinG());
        e.setCarbsG(row.carbsG());
        e.setFatG(row.fatG());
        e.setFiberG(row.fiberG());
        e.setSodiumMg(row.sodiumMg());
        if (row.portions() != null) {
            e.setPortions(row.portions().stream().map(p -> new FoodPortion(p.name(), p.nameEn(), p.grams())).toList());
        }
        e.setGlycemicGrade(row.glycemicGrade());
        e.setGradesReason(row.gradesReason());
        e.setGradesReasonEn(row.gradesReasonEn());
        e.setEstimatedFields(row.estimatedFields());
        e.setSource(row.source());
        e.setPhotoId(row.photoId());
    }

    @Override
    public FoodRow toRow(Food e) {
        return new FoodRow(
                e.getId(),
                e.getName(),
                e.getNameEn(),
                e.getBrand(),
                e.getDescription(),
                e.getBarcode(),
                e.getCountry(),
                e.getCategory(),
                e.isCooked(),
                e.getKcal(),
                e.getProteinG(),
                e.getCarbsG(),
                e.getFatG(),
                e.getFiberG(),
                e.getSodiumMg(),
                e.getPortions().stream().map(p -> new FoodRow.Portion(p.name(), p.nameEn(), p.grams())).toList(),
                e.getGlycemicGrade(),
                e.getGradesReason(),
                e.getGradesReasonEn(),
                e.getEstimatedFields(),
                e.getSource(),
                e.getPhotoId(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }

    @Override
    protected String visibleRows() {
        return "(e.kitchenId is null or e.kitchenId = :kitchenId)";
    }

    @Override
    protected boolean isOwnedBy(Food food, SyncActor actor) {
        return food.getKitchenId() == null ? actor.isAdmin() : food.getKitchenId().equals(actor.kitchenId());
    }

    /** An admin's new food goes to the general base, unless they send a kitchen; anyone else's to their kitchen. */
    @Override
    protected void setOwner(Food food, FoodRow row, SyncActor actor) {
        food.setCreatedBy(actor.userId());
        food.setKitchenId(actor.isAdmin() && row.kitchenId() == null ? null : actor.kitchenId());
    }

    @Override
    protected boolean isReadOnly(Food food, SyncActor actor) {
        return food.getKitchenId() != null && !actor.canEditKitchen();
    }
}
