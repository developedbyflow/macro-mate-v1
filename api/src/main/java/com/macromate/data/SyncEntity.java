package com.macromate.data;

import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/**
 * A row that phones keep a copy of. {@code version} is the number a phone uses to ask "what changed since?";
 * it isn't Hibernate's {@code @Version} (the last save wins, by design).
 */
@Getter
@Setter
@MappedSuperclass
public abstract class SyncEntity {
    @Id
    private UUID id;
    private Instant createdAt;
    private Instant updatedAt;
    /** Set instead of deleting the row, so the other phones find out it's gone. */
    private Instant deletedAt;
    private long version;
}
