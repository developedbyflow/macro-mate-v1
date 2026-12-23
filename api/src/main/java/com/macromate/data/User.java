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
 * The columns are those of ASP.NET Core Identity, from the old .NET API. Saves only the columns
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
    /** False for a reader, who only sees the kitchen; always true for its owner. */
    private boolean canEditKitchen = true;
    @Column(name = "is_demo")
    private boolean demo;
    private Instant demoExpiresAt;
}
