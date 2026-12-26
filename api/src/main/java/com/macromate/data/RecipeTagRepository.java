package com.macromate.data;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RecipeTagRepository extends JpaRepository<RecipeTag, UUID> {

    @Query("select distinct t.name from RecipeTag t where t.kitchenId = :kitchenId and t.deletedAt is null order by t.name")
    List<String> findNamesIn(UUID kitchenId);
}
