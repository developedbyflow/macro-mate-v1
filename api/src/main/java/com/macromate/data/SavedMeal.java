package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Its items are copied where it's used, so changing it later doesn't change the plans it was put in. */
@Getter
@Setter
@Entity
@Table(name = "saved_meals")
public class SavedMeal extends KitchenEntity {
    private String name;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<StoredMealItem> items = new ArrayList<>();
}
