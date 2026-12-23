package com.macromate.sync;

import com.macromate.auth.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sync")
@RequiredArgsConstructor
class SyncController {
    private final SyncService sync;
    private final CurrentUser me;

    @GetMapping
    SyncPullResponse pull(@RequestParam long since) {
        return sync.pull(me.id(), since);
    }

    @PostMapping
    SyncPushResponse push(@RequestBody SyncPushRequest request) {
        return sync.push(me.id(), request.changes());
    }
}
