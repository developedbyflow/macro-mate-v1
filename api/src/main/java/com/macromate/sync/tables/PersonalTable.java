package com.macromate.sync.tables;

import com.macromate.data.PersonalEntity;
import com.macromate.sync.SyncActor;
import com.macromate.sync.rows.SyncRow;

/** Seen and changed only by the person it belongs to. */
abstract class PersonalTable<E extends PersonalEntity, R extends SyncRow> extends SyncTable<E, R> {

    protected PersonalTable(Class<E> entityType, Class<R> rowType) {
        super(entityType, rowType);
    }

    @Override
    protected String visibleRows() {
        return "e.userId = :userId";
    }

    @Override
    protected boolean isOwnedBy(E entity, SyncActor actor) {
        return entity.getUserId().equals(actor.userId());
    }

    @Override
    protected void setOwner(E entity, R row, SyncActor actor) {
        entity.setUserId(actor.userId());
    }
}
