package com.macromate.sync.tables;

import com.macromate.data.DayPlan;
import com.macromate.sync.rows.DayPlanRow;
import org.springframework.stereotype.Component;

@Component
public class DayPlanTable extends PersonalTable<DayPlan, DayPlanRow> {
    DayPlanTable() {
        super(DayPlan.class, DayPlanRow.class);
    }

    @Override
    protected String validate(DayPlanRow row) {
        return row.date() == null ? "date-required" : null;
    }

    @Override
    protected void copy(DayPlanRow row, DayPlan e) {
        e.setDate(row.date());
        e.setMealPlanId(row.mealPlanId());
        e.setCompletedAt(row.completedAt());
    }

    @Override
    protected DayPlanRow toRow(DayPlan e) {
        return new DayPlanRow(
                e.getId(),
                e.getDate(),
                e.getMealPlanId(),
                e.getCompletedAt(),
                e.getUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
