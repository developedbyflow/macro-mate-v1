package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "pantry_items")
public class PantryItem extends KitchenEntity {
    private UUID foodId;
}
