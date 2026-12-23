package com.macromate.kitchens;

import org.jspecify.annotations.Nullable;

/** {@code canEdit}: an editor, which is also what they are when it's left out; otherwise a reader. */
record CreateInviteRequest(@Nullable Boolean canEdit) {}
