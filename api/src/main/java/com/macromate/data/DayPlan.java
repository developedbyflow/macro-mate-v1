package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "day_plans")
public class DayPlan extends PersonalEntity {
    private LocalDate date;
    private UUID mealPlanId;
    private Instant completedAt;
}
