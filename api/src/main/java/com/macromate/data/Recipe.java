package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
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
@Table(name = "recipes")
public class Recipe extends KitchenEntity {
    private String name;
    private String instructions;
    private Integer prepTimeMin;
    private String difficulty;
    private UUID photoId;
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> ingredientFoodIds = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.JSON)
    private List<Seasoning> seasonings = new ArrayList<>();
    /** Codes from {@link RecipeTags}, or words of whoever wrote the recipe. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> tags = new ArrayList<>();
    /** "auto": the app reads it from the ingredients. */
    private String diet = "auto";
    @JdbcTypeCode(SqlTypes.JSON)
    private List<StepPhoto> stepPhotos = new ArrayList<>();
    /** A link to a clip, or empty. */
    private String videoUrl = "";
}
