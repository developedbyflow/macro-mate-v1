package com.macromate.sync;

import java.time.Instant;

/** The version and time all the rows of one write get. */
public record SyncStamp(long version, Instant now) {}
