package com.macromate.data;

import jakarta.persistence.MappedSuperclass;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@MappedSuperclass
public abstract class SharedEntity extends SyncEntity {
    private UUID createdBy;
}
