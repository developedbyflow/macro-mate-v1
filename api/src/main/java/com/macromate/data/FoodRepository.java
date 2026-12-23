package com.macromate.data;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface FoodRepository extends JpaRepository<Food, UUID> {

    /** The general base and the kitchen's own foods. */
    @Query("""
            select f from Food f
            where f.deletedAt is null and (f.kitchenId is null or f.kitchenId = :kitchenId)
            order by f.category, f.name""")
    List<Food> findUsableIn(UUID kitchenId);

    List<Food> findByKitchenIdIsNullAndDeletedAtIsNull();

    /** What people added to their own kitchens. Demo accounts don't count. */
    @Query("""
            select f from Food f
            where f.kitchenId is not null and f.deletedAt is null
            and not exists (select 1 from User u where u.kitchenId = f.kitchenId and u.demo)""")
    List<Food> findAddedByKitchens();

    @Query("select p.foodId from PantryItem p where p.kitchenId = :kitchenId and p.deletedAt is null")
    Set<UUID> findIdsInPantry(UUID kitchenId);
}
