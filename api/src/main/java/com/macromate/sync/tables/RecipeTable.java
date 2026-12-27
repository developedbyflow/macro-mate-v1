package com.macromate.sync.tables;

import com.macromate.data.Recipe;
import com.macromate.data.RecipeTags;
import com.macromate.data.Seasoning;
import com.macromate.data.StepPhoto;
import com.macromate.sync.rows.RecipeRow;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class RecipeTable extends KitchenTable<Recipe, RecipeRow> {
    private static final Set<String> DIFFICULTIES = Set.of("easy", "medium", "hard");
    private static final Set<String> DIETS = Set.of("auto", "none", "vegetarian", "ovo_lacto", "lacto", "ovo", "vegan", "pescatarian", "carnivore");
    private static final int MAX_SEASONINGS = 200;
    private static final int MAX_STEP_PHOTOS = 100;
    private static final int MAX_URL_LENGTH = 500;

    RecipeTable() {
        super(Recipe.class, RecipeRow.class);
    }

    @Override
    protected String validate(RecipeRow row) {
        if (row.name().isBlank()) return "name-required";
        if (!DIFFICULTIES.contains(row.difficulty())) return "invalid-difficulty";
        if (row.prepTimeMin() != null && !inRange(row.prepTimeMin(), 0, 1440)) return "invalid-prep-time";
        if (row.seasonings() != null && (row.seasonings().size() > MAX_SEASONINGS || !row.seasonings().stream().allMatch(RecipeTable::isValid))) return "invalid-seasoning";
        if (row.tags() != null && (row.tags().size() > RecipeTags.MAX_COUNT || !row.tags().stream().allMatch(RecipeTable::isValid))) return "invalid-tag";
        if (row.diet() != null && !DIETS.contains(row.diet())) return "invalid-diet";
        if (row.stepPhotos() != null && (row.stepPhotos().size() > MAX_STEP_PHOTOS || !row.stepPhotos().stream().allMatch(RecipeTable::isValid))) return "invalid-step-photo";
        if (row.videoUrl() != null && !isLink(row.videoUrl())) return "invalid-video";
        return null;
    }

    private static boolean isValid(RecipeRow.Seasoning seasoning) {
        return seasoning != null && seasoning.foodId() != null && seasoning.forFoodId() != null;
    }

    private static boolean isValid(String tag) {
        return tag != null && !tag.isBlank() && tag.length() <= RecipeTags.MAX_LENGTH;
    }

    private static boolean isValid(RecipeRow.StepPhoto photo) {
        return photo != null && photo.step() >= 0 && photo.photoId() != null;
    }

    /** Only web pages: the app opens it, so it must never be something like "javascript:". */
    private static boolean isLink(String url) {
        return url.isEmpty() || url.length() <= MAX_URL_LENGTH && (url.startsWith("https://") || url.startsWith("http://"));
    }

    @Override
    protected void copy(RecipeRow row, Recipe e) {
        e.setName(row.name());
        e.setInstructions(row.instructions());
        e.setPrepTimeMin(row.prepTimeMin());
        e.setDifficulty(row.difficulty());
        e.setPhotoId(row.photoId());
        e.setIngredientFoodIds(row.ingredientFoodIds());
        // An app from before these doesn't send them, and must not empty them.
        if (row.seasonings() != null) e.setSeasonings(row.seasonings().stream().map(s -> new Seasoning(s.foodId(), s.forFoodId())).toList());
        if (row.tags() != null) e.setTags(row.tags());
        if (row.diet() != null) e.setDiet(row.diet());
        if (row.stepPhotos() != null) e.setStepPhotos(row.stepPhotos().stream().map(p -> new StepPhoto(p.step(), p.photoId())).toList());
        if (row.videoUrl() != null) e.setVideoUrl(row.videoUrl());
    }

    @Override
    protected RecipeRow toRow(Recipe e) {
        return new RecipeRow(
                e.getId(),
                e.getName(),
                e.getInstructions(),
                e.getPrepTimeMin(),
                e.getDifficulty(),
                e.getPhotoId(),
                e.getIngredientFoodIds(),
                e.getSeasonings().stream().map(s -> new RecipeRow.Seasoning(s.foodId(), s.forFoodId())).toList(),
                e.getTags(),
                e.getDiet(),
                e.getStepPhotos().stream().map(p -> new RecipeRow.StepPhoto(p.step(), p.photoId())).toList(),
                e.getVideoUrl(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
