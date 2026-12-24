package com.macromate.admin;

import com.macromate.auth.CurrentUser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** For anyone with an account, like {@link FoodReportController}. */
@RestController
@RequiredArgsConstructor
class FoodProposalController {
    private final FoodDemands demand;
    private final CurrentUser me;

    @PostMapping("/api/foods/{foodId}/proposal")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void propose(@PathVariable UUID foodId) {
        demand.propose(foodId, me.id());
    }
}
