package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** A tag the kitchen can put on its recipes. The recipes keep its name, so renaming it changes them too. */
@Getter
@Setter
@Entity
@Table(name = "recipe_tags")
public class RecipeTag extends KitchenEntity {
    private String name;
}
