package com.macromate.data;

import com.macromate.common.ApiException;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.http.HttpStatus;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByNormalizedEmail(String normalizedEmail);

    /** For someone logged in; their account may have been deleted since. */
    default User getLoggedIn(UUID id) {
        return findById(id).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "InvalidCredentials"));
    }

    /** Locks the row, so parallel wrong passwords are counted one by one. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.normalizedEmail = :normalizedEmail")
    Optional<User> findForLogin(String normalizedEmail);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findForLogin(UUID id);

    List<User> findByKitchenId(UUID kitchenId);

    List<User> findByKitchenIdOrderByDisplayName(UUID kitchenId);

    /** Another member, one who can edit if there is any. */
    Optional<User> findFirstByKitchenIdAndIdNotOrderByCanEditKitchenDescIdAsc(UUID kitchenId, UUID id);

    int countByKitchenId(UUID kitchenId);

    int countByDemoTrue();

    List<User> findByDemoTrueAndDemoExpiresAtBefore(Instant now);

    @NativeQuery("""
            select exists (
                select 1 from user_roles ur join roles r on r.id = ur.role_id
                where ur.user_id = :userId and r.normalized_name = 'ADMIN')
            """)
    boolean isAdmin(UUID userId);

    @NativeQuery("select ur.user_id from user_roles ur join roles r on r.id = ur.role_id where r.normalized_name = 'ADMIN'")
    Set<UUID> findAdminIds();

    List<User> findByDemoFalseOrderByDisplayName();
}
