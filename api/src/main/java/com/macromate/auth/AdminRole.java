package com.macromate.auth;

import com.macromate.common.ApiException;
import com.macromate.data.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Who manages the general food base and the other accounts. There is always at least one admin. */
@Component
@RequiredArgsConstructor
public class AdminRole {
    private final UserRepository users;
    private final JdbcClient jdbc;

    @Transactional
    public void give(UUID userId) {
        jdbc.sql("""
                insert into user_roles (user_id, role_id)
                select ?, id from roles where normalized_name = 'ADMIN'
                on conflict do nothing""").param(userId).update();
    }

    @Transactional
    public void take(UUID userId) {
        requireAnother(userId);
        jdbc.sql("""
                delete from user_roles
                where user_id = ? and role_id = (select id from roles where normalized_name = 'ADMIN')""").param(userId).update();
    }

    /**
     * Refuses when this account is the only admin. Locks the role until the transaction ends, so two admins can't
     * remove each other at the same moment.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void requireAnother(UUID userId) {
        jdbc.sql("select id from roles where normalized_name = 'ADMIN' for update").query(UUID.class).single();
        var admins = users.findAdminIds();
        if (admins.size() == 1 && admins.contains(userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "LastAdmin");
        }
    }
}
