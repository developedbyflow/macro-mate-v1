package com.macromate.kitchens;

record AcceptInviteRequest(Boolean bringMine) {
    AcceptInviteRequest {
        bringMine = Boolean.TRUE.equals(bringMine);
    }
}
