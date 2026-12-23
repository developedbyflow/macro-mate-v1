package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "weight_entries")
public class WeightEntry extends PersonalEntity {
    private LocalDate date;
    private double weightKg;
}
