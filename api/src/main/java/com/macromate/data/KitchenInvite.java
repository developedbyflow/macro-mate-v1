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
@Table(name = "kitchen_invites")
public class KitchenInvite {
    @Id
    private String token;
    private UUID kitchenId;
    private UUID createdBy;
    private Instant createdAt;
    private Instant expiresAt;
    private Instant usedAt;
    private UUID usedBy;
    /** Whether the one who uses it becomes an editor or a reader. */
    private boolean canEdit = true;
}
