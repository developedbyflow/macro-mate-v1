package com.macromate.admin;

import java.time.Instant;
import java.util.UUID;

public record OpenReport(UUID id, UUID foodId, String foodName, String message, String reporterName, Instant createdAt) {}
