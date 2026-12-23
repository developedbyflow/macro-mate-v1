package com.macromate.sync.tables;

import com.macromate.data.FoodCategories;
import com.macromate.data.UserProfile;
import com.macromate.sync.SyncActor;
import com.macromate.sync.rows.UserProfileRow;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class UserProfileTable extends PersonalTable<UserProfile, UserProfileRow> {
    private static final Set<String> SEXES = Set.of("male", "female");
    private static final Set<String> ACTIVITY_LEVELS = Set.of("sedentary", "light", "moderate", "very_active");
    private static final Set<String> GOALS = Set.of("lose", "maintain", "gain");

    UserProfileTable() {
        super(UserProfile.class, UserProfileRow.class);
    }

    @Override
    protected String validate(UserProfileRow row) {
        if (row.sex() != null && !SEXES.contains(row.sex())) return "invalid-sex";
        if (row.activityLevel() != null && !ACTIVITY_LEVELS.contains(row.activityLevel())) return "invalid-activity";
        if (row.goal() != null && !GOALS.contains(row.goal())) return "invalid-goal";
        if (row.goalWeightKg() != null && !inRange(row.goalWeightKg(), 20, 400)) return "invalid-goal-weight";
        if (row.goalStartWeightKg() != null && !inRange(row.goalStartWeightKg(), 20, 400)) return "invalid-goal-weight";
        if (row.weeklyRateKg() != null && !inRange(row.weeklyRateKg(), 0, 1.5)) return "invalid-weekly-rate";
        if (!row.excludedCategories().stream().allMatch(FoodCategories::isValid)) return "invalid-category";
        return null;
    }

    @Override
    protected void copy(UserProfileRow row, UserProfile e) {
        e.setSex(row.sex());
        e.setBirthYear(row.birthYear());
        e.setHeightCm(row.heightCm());
        e.setWeightKg(row.weightKg());
        e.setActivityLevel(row.activityLevel());
        e.setGoal(row.goal());
        e.setGoalWeightKg(row.goalWeightKg());
        e.setWeeklyRateKg(row.weeklyRateKg());
        e.setGoalStartWeightKg(row.goalStartWeightKg());
        e.setGoalStartDate(row.goalStartDate());
        e.setTargetKcal(row.targetKcal());
        e.setTargetProteinG(row.targetProteinG());
        e.setTargetCarbsG(row.targetCarbsG());
        e.setTargetFatG(row.targetFatG());
        e.setTargetFiberG(row.targetFiberG());
        e.setTargetSodiumMg(row.targetSodiumMg());
        e.setFavoriteRecipeIds(row.favoriteRecipeIds());
        e.setExcludedFoodIds(row.excludedFoodIds());
        e.setExcludedCategories(row.excludedCategories());
        e.setExcludedRecipeIds(row.excludedRecipeIds());
        e.setLikedFoodIds(row.likedFoodIds());
    }

    @Override
    protected UserProfileRow toRow(UserProfile e) {
        return new UserProfileRow(
                e.getId(),
                e.getSex(),
                e.getBirthYear(),
                e.getHeightCm(),
                e.getWeightKg(),
                e.getActivityLevel(),
                e.getGoal(),
                e.getGoalWeightKg(),
                e.getWeeklyRateKg(),
                e.getGoalStartWeightKg(),
                e.getGoalStartDate(),
                e.getTargetKcal(),
                e.getTargetProteinG(),
                e.getTargetCarbsG(),
                e.getTargetFatG(),
                e.getTargetFiberG(),
                e.getTargetSodiumMg(),
                e.getFavoriteRecipeIds(),
                e.getExcludedFoodIds(),
                e.getExcludedCategories(),
                e.getExcludedRecipeIds(),
                e.getLikedFoodIds(),
                e.getUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }

    /** One profile a person, with the person's id. */
    @Override
    protected boolean canCreate(UUID id, UserProfileRow row, SyncActor actor) {
        return id.equals(actor.userId());
    }
}
