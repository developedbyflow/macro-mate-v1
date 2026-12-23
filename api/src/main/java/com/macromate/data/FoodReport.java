package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** Someone says a food of the general base has a wrong value. */
@Getter
@Setter
@Entity
@Table(name = "food_reports")
public class FoodReport {
    @Id
    private UUID id;
    private UUID foodId;
    private UUID userId;
    private String message;
    private Instant createdAt;
    /** Null until an admin has dealt with it. */
    private Instant resolvedAt;
}
