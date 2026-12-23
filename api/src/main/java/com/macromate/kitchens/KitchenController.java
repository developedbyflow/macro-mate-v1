package com.macromate.kitchens;

import com.macromate.auth.CurrentUser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/kitchen")
@RequiredArgsConstructor
class KitchenController {
    private final KitchenService kitchens;
    private final InviteService invites;
    private final CurrentUser me;

    @GetMapping
    KitchenInfo get() {
        return kitchens.describe(me.id());
    }

    @PostMapping("/invites")
    InviteCreated invite(@RequestBody(required = false) CreateInviteRequest request) {
        return invites.create(me.id(), request == null || !Boolean.FALSE.equals(request.canEdit()));
    }

    @PostMapping("/leave")
    LeaveResult leave() {
        return new LeaveResult(kitchens.leave(me.id()));
    }

    @PostMapping("/archive/restore")
    KitchenInfo restoreArchive() {
        kitchens.restoreArchive(me.id());
        return kitchens.describe(me.id());
    }

    @PutMapping("/members/{memberId}/role")
    KitchenInfo setRole(@PathVariable UUID memberId, @RequestBody SetMemberRoleRequest request) {
        kitchens.setCanEdit(me.id(), memberId, request.canEdit());
        return kitchens.describe(me.id());
    }

    @PostMapping("/members/{memberId}/remove")
    KitchenInfo removeMember(@PathVariable UUID memberId) {
        kitchens.removeMember(me.id(), memberId);
        return kitchens.describe(me.id());
    }
}
