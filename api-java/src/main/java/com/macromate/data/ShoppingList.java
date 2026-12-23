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
@Table(name = "shopping_lists")
public class ShoppingList extends KitchenEntity {
    private String name;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<StoredListPlan> plans = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> checkedKeys = new ArrayList<>();
}
