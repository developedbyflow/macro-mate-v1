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

/** {@code kitchenId} is null for a food of the general base, which every account sees. */
@Getter
@Setter
@Entity
@Table(name = "foods")
public class Food extends SharedEntity {
    private String name;
    private String nameEn;
    private String brand;
    /** What is in it, in the words of whoever added it. */
    private String description;
    private String barcode;
    /** Two letters, like "RO": where someone bought it. Null for foods that are the same everywhere. */
    private String country;
    private String category;
    /** The values are for the cooked food. Only for meat, fish, grains and legumes; the app shows the others without a state. */
    private boolean cooked;
    private double kcal;
    private double proteinG;
    private double carbsG;
    private double fatG;
    private double fiberG;
    private double sodiumMg;
    /** The first one is the main one: it fills in the grams and counts the pieces on the shopping list. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<FoodPortion> portions = new ArrayList<>();
    private String glycemicGrade;
    private String gradesReason;
    private String gradesReasonEn;
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> estimatedFields = new ArrayList<>();
    private String source;
    private UUID photoId;
    private UUID kitchenId;
}
