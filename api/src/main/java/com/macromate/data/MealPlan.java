package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Setter
@Entity
@Table(name = "meal_plans")
public class MealPlan extends KitchenEntity {
    private String name;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<StoredMeal> meals = new ArrayList<>();
}
