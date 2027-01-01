package com.macromate.sync;

import com.macromate.common.ApiException;
import com.macromate.data.UserRepository;
import com.macromate.sync.rows.SyncRow;
import com.macromate.sync.tables.SyncTable;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
class SyncService {
    private static final int MAX_CHANGES = 2000;

    private final SyncTables tables;
    private final SyncWriter writer;
    private final UserRepository users;

    /** Repeatable read: all the lists come from the same moment, so the cursor fits all of them. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    SyncPullResponse pull(UUID userId, long since) {
        var actor = actor(userId);
        var members = users.findByKitchenId(actor.kitchenId()).stream()
                .map(u -> new SyncPullResponse.Member(u.getId(), u.getDisplayName()))
                .toList();
        var foods = tables.foods().changedSince(since, actor);
        var recipes = tables.recipes().changedSince(since, actor);
        var variants = tables.recipeVariants().changedSince(since, actor);
        var tags = tables.recipeTags().changedSince(since, actor);
        var plans = tables.mealPlans().changedSince(since, actor);
        var meals = tables.savedMeals().changedSince(since, actor);
        var lists = tables.shoppingLists().changedSince(since, actor);
        var pantry = tables.pantryItems().changedSince(since, actor);
        var days = tables.dayPlans().changedSince(since, actor);
        var journal = tables.journalEntries().changedSince(since, actor);
        var profiles = tables.userProfiles().changedSince(since, actor);
        var weights = tables.weightEntries().changedSince(since, actor);
        var measurements = tables.measurements().changedSince(since, actor);

        var cursor = List.of(foods, recipes, variants, tags, plans, meals, lists, pantry, days, journal, profiles, weights, measurements).stream()
                .flatMap(Collection::stream)
                .mapToLong(SyncRow::version)
                .max()
                .orElse(since);
        return new SyncPullResponse(cursor, actor.kitchenId(), actor.canEditKitchen(), members, foods, recipes, variants, tags, plans, meals, lists, pantry, days, journal, profiles, weights, measurements);
    }

    SyncPushResponse push(UUID userId, List<SyncChange> changes) {
        if (changes.size() > MAX_CHANGES) {
            throw new ApiException(HttpStatus.CONTENT_TOO_LARGE, "TooManyChanges");
        }
        var byName = tables.byName();
        return writer.write(stamp -> {
            var actor = actor(userId);
            var rejected = new ArrayList<SyncPushResponse.Rejected>();
            for (var change : lastPerRow(changes)) {
                SyncTable<?, ?> table = change.table() == null ? null : byName.get(change.table());
                var reason = table == null ? "unknown-table" : table.apply(change, actor, stamp);
                if (reason != null) {
                    rejected.add(new SyncPushResponse.Rejected(change.table(), change.id(), reason));
                }
            }
            return new SyncPushResponse(stamp.version(), rejected);
        });
    }

    /** A row changed several times while offline is saved once, as it was last. */
    private static Collection<SyncChange> lastPerRow(List<SyncChange> changes) {
        record Row(String table, UUID id) {}
        var last = new LinkedHashMap<Row, SyncChange>();
        for (var change : changes) {
            last.putLast(new Row(change.table(), change.id()), change);
        }
        return last.values();
    }

    private SyncActor actor(UUID userId) {
        var user = users.getLoggedIn(userId);
        return new SyncActor(userId, user.getKitchenId(), user.isCanEditKitchen(), users.isAdmin(userId));
    }
}
