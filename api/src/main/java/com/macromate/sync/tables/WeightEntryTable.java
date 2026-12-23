package com.macromate.sync.tables;

import com.macromate.data.WeightEntry;
import com.macromate.sync.rows.WeightEntryRow;
import org.springframework.stereotype.Component;

@Component
public class WeightEntryTable extends PersonalTable<WeightEntry, WeightEntryRow> {
    WeightEntryTable() {
        super(WeightEntry.class, WeightEntryRow.class);
    }

    @Override
    protected String validate(WeightEntryRow row) {
        if (row.date() == null) return "date-required";
        return inRange(row.weightKg(), 20, 400) ? null : "invalid-weight";
    }

    @Override
    protected void copy(WeightEntryRow row, WeightEntry e) {
        e.setDate(row.date());
        e.setWeightKg(row.weightKg());
    }

    @Override
    protected WeightEntryRow toRow(WeightEntry e) {
        return new WeightEntryRow(
                e.getId(),
                e.getDate(),
                e.getWeightKg(),
                e.getUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
