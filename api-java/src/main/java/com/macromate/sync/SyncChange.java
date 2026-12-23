package com.macromate.sync;

import java.util.UUID;
import tools.jackson.databind.JsonNode;

public record SyncChange(String table, String op, UUID id, JsonNode data) {}
