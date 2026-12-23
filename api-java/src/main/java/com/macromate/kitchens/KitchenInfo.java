package com.macromate.kitchens;

import java.util.List;
import java.util.UUID;

/** {@code archive} is what this person left aside when they joined the kitchen; null when there's none. */
record KitchenInfo(UUID id, UUID ownerId, List<Member> members, ArchiveSummary archive) {
    record Member(UUID id, String displayName) {}
}
