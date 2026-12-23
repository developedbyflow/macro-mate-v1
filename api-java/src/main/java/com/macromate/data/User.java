package com.macromate.data;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.DynamicUpdate;

/**
 * The columns are those of ASP.NET Core Identity, kept while both APIs use the same database. Saves only the columns
 * that changed, so a login and a move to another kitchen at the same moment don't undo each other.
 */
@Getter
@Setter
@Entity
@DynamicUpdate
@Table(name = "users")
public class User {
    @Id
    private UUID id;
    private String displayName;
    private String userName;
    private String normalizedUserName;
    private String email;
    private String normalizedEmail;
    private boolean emailConfirmed;
    private String passwordHash;
    private String securityStamp;
    private String concurrencyStamp;
    private String phoneNumber;
    private boolean phoneNumberConfirmed;
    private boolean twoFactorEnabled;
    private Instant lockoutEnd;
    private boolean lockoutEnabled;
    private int accessFailedCount;
    private UUID kitchenId;
    private UUID archiveKitchenId;
    @Column(name = "is_demo")
    private boolean demo;
    private Instant demoExpiresAt;
}
