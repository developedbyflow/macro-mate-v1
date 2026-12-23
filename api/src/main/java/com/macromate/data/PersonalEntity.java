package com.macromate.data;

import jakarta.persistence.MappedSuperclass;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** Belongs to one person, even in a shared kitchen. */
@Getter
@Setter
@MappedSuperclass
public abstract class PersonalEntity extends SyncEntity {
    private UUID userId;
}
