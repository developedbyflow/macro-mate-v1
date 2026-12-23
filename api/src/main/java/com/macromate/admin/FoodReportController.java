package com.macromate.admin;

import com.macromate.auth.CurrentUser;
import com.macromate.common.RateLimited;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The one endpoint here that anyone with an account can use. */
@RestController
@RequiredArgsConstructor
class FoodReportController {
    private final FoodReports reports;
    private final CurrentUser me;

    @RateLimited
    @PostMapping("/api/foods/{foodId}/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void report(@PathVariable UUID foodId, @RequestBody FoodReportRequest request) {
        reports.send(me.id(), foodId, request.message());
    }
}
