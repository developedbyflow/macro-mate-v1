package com.macromate.admin;

import com.macromate.common.ApiException;
import com.macromate.data.Food;
import com.macromate.data.FoodReport;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Only foods of the general base can be reported: those of a kitchen are changed by the people in it. */
@Service
@RequiredArgsConstructor
class FoodReports {
    private final EntityManager entities;

    @Transactional
    public void send(UUID userId, UUID foodId, String message) {
        var text = message == null ? "" : message.strip();
        if (text.length() < 3 || text.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ReportMessageInvalid");
        }
        var food = entities.find(Food.class, foodId);
        if (food == null || food.getKitchenId() != null || food.getDeletedAt() != null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        var report = new FoodReport();
        report.setId(UUID.randomUUID());
        report.setFoodId(foodId);
        report.setUserId(userId);
        report.setMessage(text);
        report.setCreatedAt(Instant.now());
        entities.persist(report);
    }

    List<OpenReport> open() {
        return entities.createQuery("""
                select r.id, r.foodId, f.name, r.message, u.displayName, r.createdAt
                from FoodReport r join Food f on f.id = r.foodId join User u on u.id = r.userId
                where r.resolvedAt is null
                order by r.createdAt""", OpenReport.class).getResultList();
    }

    @Transactional
    public void resolve(UUID reportId) {
        var resolved = entities.createQuery("update FoodReport set resolvedAt = :now where id = :id and resolvedAt is null")
                .setParameter("now", Instant.now()).setParameter("id", reportId).executeUpdate();
        if (resolved == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
}
