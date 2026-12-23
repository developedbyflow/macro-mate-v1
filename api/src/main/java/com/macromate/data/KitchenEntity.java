package com.macromate.data;

import jakarta.persistence.MappedSuperclass;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** Shared by the members of one kitchen. */
@Getter
@Setter
@MappedSuperclass
public abstract class KitchenEntity extends SharedEntity {
    private UUID kitchenId;
}
