package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Setter
@Entity
@Table(name = "user_profiles")
public class UserProfile extends PersonalEntity {
    private String sex;
    private Integer birthYear;
    private Double heightCm;
    private Double weightKg;
    private String activityLevel;
    private String goal;
    private Double goalWeightKg;
    private Double weeklyRateKg;
    private Double goalStartWeightKg;
    private LocalDate goalStartDate;
    private Double targetKcal;
    private Double targetProteinG;
    private Double targetCarbsG;
    private Double targetFatG;
    private Double targetFiberG;
    private Double targetSodiumMg;
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> favoriteRecipeIds = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> excludedFoodIds = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> excludedCategories = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> excludedRecipeIds = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> likedFoodIds = new ArrayList<>();
}
