package com.macromate.kitchens;

import java.time.Instant;

record InviteCreated(String token, Instant expiresAt, boolean canEdit) {}
