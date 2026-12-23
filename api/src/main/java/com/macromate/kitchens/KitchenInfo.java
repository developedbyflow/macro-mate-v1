package com.macromate.kitchens;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** {@code archive} is what this person left aside when they joined the kitchen; null when there's none. */
record KitchenInfo(UUID id, @Nullable UUID ownerId, List<Member> members, @Nullable ArchiveSummary archive) {
    record Member(UUID id, String displayName, boolean canEdit) {}
}
