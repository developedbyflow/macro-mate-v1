package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "kitchens")
public class Kitchen {
    @Id
    private UUID id;
    private UUID ownerId;
    private Instant createdAt;
}
