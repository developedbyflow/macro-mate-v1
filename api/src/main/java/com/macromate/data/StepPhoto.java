package com.macromate.data;

import java.util.UUID;

/** The photo of one step. {@code step}: its line in the instructions, from 0. */
public record StepPhoto(int step, UUID photoId) {}
