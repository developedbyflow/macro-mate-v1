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
@Table(name = "recipe_variants")
public class RecipeVariant extends KitchenEntity {
    private UUID recipeId;
    private String name;
    private int servings;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<StoredIngredient> ingredients = new ArrayList<>();
}
