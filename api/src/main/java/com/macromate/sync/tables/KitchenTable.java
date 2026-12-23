package com.macromate.sync.tables;

import com.macromate.data.KitchenEntity;
import com.macromate.sync.SyncActor;
import com.macromate.sync.rows.SyncRow;

/** Seen by every member of the kitchen, changed by those who can edit it. */
abstract class KitchenTable<E extends KitchenEntity, R extends SyncRow> extends SyncTable<E, R> {

    protected KitchenTable(Class<E> entityType, Class<R> rowType) {
        super(entityType, rowType);
    }

    @Override
    protected String visibleRows() {
        return "e.kitchenId = :kitchenId";
    }

    @Override
    protected boolean isOwnedBy(E entity, SyncActor actor) {
        return entity.getKitchenId().equals(actor.kitchenId());
    }

    @Override
    protected void setOwner(E entity, R row, SyncActor actor) {
        entity.setCreatedBy(actor.userId());
        entity.setKitchenId(actor.kitchenId());
    }

    @Override
    protected boolean isReadOnly(E entity, SyncActor actor) {
        return !actor.canEditKitchen();
    }
}
