package com.macromate.sync.rows;

import java.util.UUID;

/** A row as the app sends and receives it. What the server owns (owner, dates, version) is ignored when it comes in. */
public interface SyncRow {
    UUID id();

    Long version();
}
