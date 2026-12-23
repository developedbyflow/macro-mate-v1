package com.macromate.kitchens;

import java.time.Instant;
import java.util.List;

record InviteInfo(List<String> members, Instant expiresAt, boolean canEdit) {}
