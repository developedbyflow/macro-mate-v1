package com.macromate.data;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** A profile has the id of its user. */
public interface UserProfileRepository extends JpaRepository<UserProfile, UUID> {}
