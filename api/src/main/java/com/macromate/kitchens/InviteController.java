package com.macromate.kitchens;

import com.macromate.auth.CurrentUser;
import com.macromate.auth.LoginSessions;
import com.macromate.auth.MeResponse;
import com.macromate.common.RateLimited;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/invites/{token}")
@RequiredArgsConstructor
class InviteController {
    private final InviteService invites;
    private final KitchenService kitchens;
    private final LoginSessions sessions;
    private final CurrentUser me;

    @RateLimited
    @GetMapping
    InviteInfo describe(@PathVariable String token) {
        return invites.describe(token);
    }

    @RateLimited
    @PostMapping("/accept")
    KitchenInfo accept(@PathVariable String token, @RequestBody AcceptInviteRequest request) {
        invites.accept(me.id(), token, request.bringMine());
        return kitchens.describe(me.id());
    }

    @RateLimited
    @PostMapping("/register")
    MeResponse register(@PathVariable String token, @RequestBody RegisterRequest body, HttpServletRequest request, HttpServletResponse response) {
        return sessions.start(invites.register(token, body), request, response);
    }
}
