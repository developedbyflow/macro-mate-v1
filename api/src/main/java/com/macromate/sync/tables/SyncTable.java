package com.macromate.sync.tables;

import com.macromate.data.SyncEntity;
import com.macromate.sync.SyncActor;
import com.macromate.sync.SyncChange;
import com.macromate.sync.SyncStamp;
import com.macromate.sync.rows.SyncRow;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * One synced table: who sees its rows, who may change them, which values are allowed.
 *
 * @param <E> the row in the database
 * @param <R> the same row as the app sends and receives it
 */
public abstract class SyncTable<E extends SyncEntity, R extends SyncRow> {
    private final Class<E> entityType;
    private final Class<R> rowType;

    @PersistenceContext
    private EntityManager entities;
    @Autowired
    private JsonMapper json;

    protected SyncTable(Class<E> entityType, Class<R> rowType) {
        this.entityType = entityType;
        this.rowType = rowType;
    }

    /** The condition, on {@code e}, for the rows this person sees; may use {@code :kitchenId} or {@code :userId}. */
    protected abstract String visibleRows();

    protected abstract boolean isOwnedBy(E entity, SyncActor actor);

    protected abstract void setOwner(E entity, R row, SyncActor actor);

    /** Null when the row is fine, otherwise why not. */
    protected abstract String validate(R row);

    /** Copies what the app may change; the owner, the dates and the version stay the server's. */
    protected abstract void copy(R row, E entity);

    protected abstract R toRow(E entity);

    protected boolean canCreate(UUID id, R row, SyncActor actor) {
        return true;
    }

    /** For a row that is theirs, or that they are creating. */
    protected boolean isReadOnly(E entity, SyncActor actor) {
        return false;
    }

    protected boolean canRevive() {
        return false;
    }

    public List<R> changedSince(long version, SyncActor actor) {
        var query = entities.createQuery("select e from %s e where e.version > :since and %s".formatted(entityType.getSimpleName(), visibleRows()), entityType);
        query.setParameter("since", version);
        for (var parameter : query.getParameters()) {
            switch (parameter.getName()) {
                case "kitchenId" -> query.setParameter("kitchenId", actor.kitchenId());
                case "userId" -> query.setParameter("userId", actor.userId());
                default -> { }
            }
        }
        return query.getResultList().stream().map(this::toRow).toList();
    }

    /** Null when the change was saved, otherwise why it was refused. */
    public String apply(SyncChange change, SyncActor actor, SyncStamp stamp) {
        var existing = entities.find(entityType, change.id());
        if (existing != null && !isOwnedBy(existing, actor)) {
            return "not-owner";
        }
        if (existing != null && isReadOnly(existing, actor)) {
            return "read-only";
        }
        return switch (change.op()) {
            case "delete" -> delete(existing, stamp);
            case "upsert" -> upsert(existing, change, actor, stamp);
            case null, default -> "unknown-op";
        };
    }

    private String delete(E existing, SyncStamp stamp) {
        if (existing != null && existing.getDeletedAt() == null) {
            existing.setDeletedAt(stamp.now());
            mark(existing, stamp);
        }
        return null;
    }

    private String upsert(E existing, SyncChange change, SyncActor actor, SyncStamp stamp) {
        if (change.data() == null || change.data().isNull()) {
            return "missing-data";
        }
        R row;
        try {
            row = json.treeToValue(change.data(), rowType);
        } catch (JacksonException e) {
            return "invalid-data";
        }
        var error = validate(row);
        if (error != null) {
            return error;
        }

        if (existing == null) {
            if (!canCreate(change.id(), row, actor)) {
                return "cannot-create";
            }
            var created = BeanUtils.instantiateClass(entityType);
            created.setId(change.id());
            created.setCreatedAt(stamp.now());
            setOwner(created, row, actor);
            if (isReadOnly(created, actor)) {
                return "read-only";
            }
            copy(row, created);
            mark(created, stamp);
            entities.persist(created);
            return null;
        }

        if (existing.getDeletedAt() != null && !canRevive()) {
            return "deleted";
        }
        existing.setDeletedAt(null);
        copy(row, existing);
        mark(existing, stamp);
        return null;
    }

    private static void mark(SyncEntity entity, SyncStamp stamp) {
        entity.setUpdatedAt(stamp.now());
        entity.setVersion(stamp.version());
    }

    protected static boolean inRange(double value, double min, double max) {
        return Double.isFinite(value) && value >= min && value <= max;
    }

    protected static boolean isMissing(UUID id) {
        return id == null || (id.getMostSignificantBits() == 0 && id.getLeastSignificantBits() == 0);
    }
}
