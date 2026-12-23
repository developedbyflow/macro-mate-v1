package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** What was eaten, with its values copied at that moment: changing the recipe later doesn't change the past. */
@Getter
@Setter
@Entity
@Table(name = "journal_entries")
public class JournalEntry extends PersonalEntity {
    private LocalDate date;
    private String mealLabel;
    private UUID mealItemId;
    private String kind;
    private UUID variantId;
    private Double servings;
    private UUID foodId;
    private Double grams;
    private String name;
    private double kcal;
    private double proteinG;
    private double carbsG;
    private double fatG;
    private double fiberG;
    private double sodiumMg;
}
