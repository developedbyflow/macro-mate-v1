package com.macromate.sync;

import java.util.List;
import java.util.UUID;

record SyncPushResponse(long version, List<Rejected> rejected) {
    record Rejected(String table, UUID id, String reason) {}
}
