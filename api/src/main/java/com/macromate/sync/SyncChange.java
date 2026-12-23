package com.macromate.sync;

import java.util.UUID;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;

public record SyncChange(String table, String op, UUID id, @Nullable JsonNode data) {}
