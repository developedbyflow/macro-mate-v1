package com.macromate.sync.tables;

import com.macromate.data.PantryIds;
import com.macromate.data.PantryItem;
import com.macromate.sync.SyncActor;
import com.macromate.sync.rows.PantryItemRow;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class PantryItemTable extends KitchenTable<PantryItem, PantryItemRow> {
    PantryItemTable() {
        super(PantryItem.class, PantryItemRow.class);
    }

    @Override
    protected String validate(PantryItemRow row) {
        return isMissing(row.foodId()) ? "food-required" : null;
    }

    @Override
    protected void copy(PantryItemRow row, PantryItem e) {
        e.setFoodId(row.foodId());
    }

    @Override
    protected PantryItemRow toRow(PantryItem e) {
        return new PantryItemRow(
                e.getId(),
                e.getFoodId(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }

    @Override
    protected boolean canCreate(UUID id, PantryItemRow row, SyncActor actor) {
        return id.equals(PantryIds.of(actor.kitchenId(), row.foodId()));
    }

    /** Its id comes from the kitchen and the food, so putting a food back in the pantry finds the deleted row. */
    @Override
    protected boolean canRevive() {
        return true;
    }
}
