package com.macromate.sync;

import java.util.List;

record SyncPushRequest(List<SyncChange> changes) {
    SyncPushRequest {
        changes = changes == null ? List.of() : changes;
    }
}
