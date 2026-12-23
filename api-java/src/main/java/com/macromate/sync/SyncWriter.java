package com.macromate.sync;

import java.time.Instant;
import java.util.function.Function;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Every write to a synced table goes through here. The writes take turns, so a higher version is always saved
 * later: a phone that has seen version 10 can't miss a 9 still being written.
 */
@Component
public class SyncWriter {
    /** The .NET API locks the same number, so the two can write to one database at the same time. */
    private static final long WRITE_LOCK = 7151;

    private final TransactionTemplate transaction;
    private final JdbcClient jdbc;

    SyncWriter(PlatformTransactionManager transactions, JdbcClient jdbc) {
        this.transaction = new TransactionTemplate(transactions);
        this.jdbc = jdbc;
    }

    public <T> T write(Function<SyncStamp, T> work) {
        return transaction.execute(_ -> {
            jdbc.sql("select pg_advisory_xact_lock(?)").param(WRITE_LOCK).query((_, _) -> true).single();
            var version = jdbc.sql("select nextval('sync_version')").query(Long.class).single();
            return work.apply(new SyncStamp(version, Instant.now()));
        });
    }
}
