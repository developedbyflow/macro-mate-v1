package com.macromate.admin;

import com.macromate.auth.CurrentUser;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Only for admins: {@code SecurityConfig} guards everything under /api/admin. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
class AdminController {
    private final UserRoles users;
    private final FoodDemands demand;
    private final FoodReports reports;
    private final CurrentUser me;

    @GetMapping("/users")
    List<AdminUser> users() {
        return users.list();
    }

    @PutMapping("/users/{userId}/role")
    AdminUser setRole(@PathVariable UUID userId, @RequestBody SetRoleRequest request) {
        return users.set(userId, request.admin());
    }

    @GetMapping("/food-demand")
    List<FoodDemand> foodDemand() {
        return demand.list();
    }

    @PostMapping("/food-demand/{foodId}/promote")
    PromotedFood promote(@PathVariable UUID foodId) {
        return demand.promote(foodId, me.id());
    }

    @GetMapping("/reports")
    List<OpenReport> reports() {
        return reports.open();
    }

    @PostMapping("/reports/{reportId}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resolve(@PathVariable UUID reportId) {
        reports.resolve(reportId);
    }
}
