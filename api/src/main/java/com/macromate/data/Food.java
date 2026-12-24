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
    public static final String PROPOSED = "proposed";
    public static final String REJECTED = "rejected";

    private String name;
    private String nameEn;
    private String brand;
    private String barcode;
    /** Two letters, like "RO": where someone bought it. Null for foods that are the same everywhere. */
    private String country;
    private String category;
    private double kcal;
    private double proteinG;
    private double carbsG;
    private double fatG;
    private double fiberG;
    private double sodiumMg;
    private Double unitWeightG;
    private String glycemicGrade;
    private String gradesReason;
    private String gradesReasonEn;
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> estimatedFields = new ArrayList<>();
    private String source;
    private UUID photoId;
    private UUID kitchenId;
    /** Null, {@link #PROPOSED} or {@link #REJECTED}: whether someone asked to have it in the general base. */
    private String proposal;
}
