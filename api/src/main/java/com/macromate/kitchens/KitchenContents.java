package com.macromate.kitchens;

import com.macromate.data.*;
import com.macromate.sync.SyncStamp;
import jakarta.persistence.EntityManager;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Component;

/** Moves or copies everything a kitchen holds. Always called inside a {@code SyncWriter.write}. */
@Component
@RequiredArgsConstructor
class KitchenContents {
    private final EntityManager entities;

    ArchiveSummary summary(UUID kitchenId) {
        return new ArchiveSummary(
                count(Food.class, kitchenId),
                count(Recipe.class, kitchenId),
                count(MealPlan.class, kitchenId),
                count(SavedMeal.class, kitchenId),
                count(ShoppingList.class, kitchenId),
                count(PantryItem.class, kitchenId));
    }

    /** The rows keep their ids, so everything that points at them stays right. */
    void move(UUID from, UUID to, SyncStamp stamp) {
        for (var type : List.of(Food.class, Recipe.class, RecipeVariant.class, MealPlan.class, SavedMeal.class, ShoppingList.class)) {
            entities.createQuery("""
                            update %s e set e.kitchenId = :to, e.version = :version, e.updatedAt = :now
                            where e.kitchenId = :from and e.deletedAt is null""".formatted(type.getSimpleName()))
                    .setParameter("to", to)
                    .setParameter("version", stamp.version())
                    .setParameter("now", stamp.now())
                    .setParameter("from", from)
                    .executeUpdate();
        }
        // Every kitchen starts with the same tags, so only the others move.
        var known = rows(RecipeTag.class, to).stream().map(tag -> tag.getName().toLowerCase()).collect(Collectors.toSet());
        for (var tag : rows(RecipeTag.class, from)) {
            if (known.add(tag.getName().toLowerCase())) {
                tag.setKitchenId(to);
            } else {
                tag.setDeletedAt(stamp.now());
            }
            mark(tag, stamp);
        }
        // A pantry row's id comes from its kitchen and food, so it can't move: a new one there, the old one deleted.
        for (var item : rows(PantryItem.class, from)) {
            addToPantry(to, item.getFoodId(), item.getCreatedBy(), stamp);
            item.setDeletedAt(stamp.now());
            mark(item, stamp);
        }
    }

    /**
     * For {@code userId}, who leaves {@code from}: copies with new ids, which point at each other instead of at the
     * originals. Their own journal, day plans and profile are then pointed at the copies too.
     */
    void copy(UUID from, UUID to, UUID userId, SyncStamp stamp) {
        var foods = new Ids();
        for (var food : rows(Food.class, from)) {
            copyRow(food, foods.next(food.getId()), stamp, copy -> copy.setKitchenId(to));
        }

        var recipes = new Ids();
        for (var recipe : rows(Recipe.class, from)) {
            copyRow(recipe, recipes.next(recipe.getId()), stamp, copy -> {
                copy.setKitchenId(to);
                copy.setIngredientFoodIds(foods.of(recipe.getIngredientFoodIds()));
                copy.setSeasonings(recipe.getSeasonings().stream()
                        .map(s -> new Seasoning(foods.of(s.foodId()), foods.of(s.forFoodId())))
                        .toList());
            });
        }

        var variants = new Ids();
        for (var variant : rows(RecipeVariant.class, from)) {
            if (!recipes.has(variant.getRecipeId())) {
                continue; // its recipe was deleted
            }
            copyRow(variant, variants.next(variant.getId()), stamp, copy -> {
                copy.setKitchenId(to);
                copy.setRecipeId(recipes.of(variant.getRecipeId()));
                copy.setIngredients(variant.getIngredients().stream()
                        .map(i -> new StoredIngredient(foods.of(i.foodId()), i.grams(), foods.of(i.forFoodId())))
                        .toList());
            });
        }

        for (var tag : rows(RecipeTag.class, from)) {
            copyRow(tag, UUID.randomUUID(), stamp, copy -> copy.setKitchenId(to));
        }

        var plans = new Ids();
        for (var plan : rows(MealPlan.class, from)) {
            copyRow(plan, plans.next(plan.getId()), stamp, copy -> {
                copy.setKitchenId(to);
                copy.setMeals(plan.getMeals().stream().map(meal -> copyMeal(meal, foods, variants)).toList());
            });
        }

        for (var meal : rows(SavedMeal.class, from)) {
            copyRow(meal, UUID.randomUUID(), stamp, copy -> {
                copy.setKitchenId(to);
                copy.setItems(copyItems(meal.getItems(), foods, variants));
            });
        }
        for (var list : rows(ShoppingList.class, from)) {
            copyRow(list, UUID.randomUUID(), stamp, copy -> {
                copy.setKitchenId(to);
                copy.setPlans(list.getPlans().stream()
                        .map(p -> new StoredListPlan(plans.of(p.mealPlanId()), p.days()))
                        .toList());
            });
        }

        for (var item : rows(PantryItem.class, from)) {
            addToPantry(to, foods.of(item.getFoodId()), item.getCreatedBy(), stamp);
        }

        for (var day : personalRows(DayPlan.class, userId)) {
            if (plans.has(day.getMealPlanId())) {
                day.setMealPlanId(plans.of(day.getMealPlanId()));
                mark(day, stamp);
            }
        }
        for (var entry : personalRows(JournalEntry.class, userId)) {
            if (variants.has(entry.getVariantId()) || foods.has(entry.getFoodId())) {
                entry.setVariantId(variants.of(entry.getVariantId()));
                entry.setFoodId(foods.of(entry.getFoodId()));
                mark(entry, stamp);
            }
        }
        for (var profile : personalRows(UserProfile.class, userId)) {
            profile.setLikedFoodIds(foods.of(profile.getLikedFoodIds()));
            profile.setExcludedFoodIds(foods.of(profile.getExcludedFoodIds()));
            profile.setFavoriteRecipeIds(recipes.of(profile.getFavoriteRecipeIds()));
            profile.setExcludedRecipeIds(recipes.of(profile.getExcludedRecipeIds()));
            mark(profile, stamp);
        }
    }

    /** The rows and the kitchen itself, for good. */
    void delete(UUID kitchenId) {
        for (var type : List.of(PantryItem.class, ShoppingList.class, SavedMeal.class, MealPlan.class, RecipeTag.class, RecipeVariant.class, Recipe.class, Food.class, KitchenInvite.class)) {
            entities.createQuery("delete from %s e where e.kitchenId = :kitchenId".formatted(type.getSimpleName()))
                    .setParameter("kitchenId", kitchenId)
                    .executeUpdate();
        }
        entities.createQuery("delete from Kitchen k where k.id = :kitchenId").setParameter("kitchenId", kitchenId).executeUpdate();
    }

    private static StoredMeal copyMeal(StoredMeal meal, Ids foods, Ids variants) {
        return new StoredMeal(meal.id(), meal.label(), copyItems(meal.items(), foods, variants));
    }

    private static List<StoredMealItem> copyItems(List<StoredMealItem> items, Ids foods, Ids variants) {
        return items.stream()
                .map(i -> new StoredMealItem(i.id(), i.kind(), variants.of(i.variantId()), i.servings(), foods.of(i.foodId()), i.grams()))
                .toList();
    }

    private <T extends SyncEntity> void copyRow(T original, UUID id, SyncStamp stamp, Consumer<T> change) {
        @SuppressWarnings("unchecked")
        var copy = (T) BeanUtils.instantiateClass(original.getClass());
        BeanUtils.copyProperties(original, copy);
        copy.setId(id);
        copy.setCreatedAt(stamp.now());
        change.accept(copy);
        mark(copy, stamp);
        entities.persist(copy);
    }

    private void addToPantry(UUID kitchenId, UUID foodId, UUID createdBy, SyncStamp stamp) {
        var id = PantryIds.of(kitchenId, foodId);
        var existing = entities.find(PantryItem.class, id);
        if (existing == null) {
            var item = new PantryItem();
            item.setId(id);
            item.setKitchenId(kitchenId);
            item.setFoodId(foodId);
            item.setCreatedBy(createdBy);
            item.setCreatedAt(stamp.now());
            mark(item, stamp);
            entities.persist(item);
        } else if (existing.getDeletedAt() != null) {
            existing.setDeletedAt(null);
            mark(existing, stamp);
        }
    }

    private <T> List<T> rows(Class<T> type, UUID kitchenId) {
        return entities.createQuery("select e from %s e where e.kitchenId = :kitchenId and e.deletedAt is null".formatted(type.getSimpleName()), type)
                .setParameter("kitchenId", kitchenId)
                .getResultList();
    }

    private <T extends PersonalEntity> List<T> personalRows(Class<T> type, UUID userId) {
        return entities.createQuery("select e from %s e where e.userId = :userId".formatted(type.getSimpleName()), type)
                .setParameter("userId", userId)
                .getResultList();
    }

    private long count(Class<?> type, UUID kitchenId) {
        return entities.createQuery("select count(e) from %s e where e.kitchenId = :kitchenId and e.deletedAt is null".formatted(type.getSimpleName()), Long.class)
                .setParameter("kitchenId", kitchenId)
                .getSingleResult();
    }

    private static void mark(SyncEntity row, SyncStamp stamp) {
        row.setUpdatedAt(stamp.now());
        row.setVersion(stamp.version());
    }

    /** Original id → its copy's id. An id that wasn't copied stays as it is: a food of the general base, for example. */
    private static final class Ids {
        private final Map<UUID, UUID> copies = new HashMap<>();

        UUID next(UUID original) {
            var copy = UUID.randomUUID();
            copies.put(original, copy);
            return copy;
        }

        boolean has(UUID id) {
            return copies.containsKey(id);
        }

        UUID of(UUID id) {
            return copies.getOrDefault(id, id);
        }

        List<UUID> of(List<UUID> ids) {
            return ids.stream().map(this::of).toList();
        }
    }
}
