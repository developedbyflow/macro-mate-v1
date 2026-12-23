package com.macromate.sync;

import java.util.UUID;

/** Who syncs: decides which rows they see and may change. */
public record SyncActor(UUID userId, UUID kitchenId, boolean canEditKitchen, boolean isAdmin) {}
