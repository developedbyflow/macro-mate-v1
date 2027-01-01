package com.macromate.sync.tables;

import com.macromate.data.Measurement;
import com.macromate.sync.rows.MeasurementRow;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class MeasurementTable extends PersonalTable<Measurement, MeasurementRow> {
    private static final int MAX_NAME_LENGTH = 40;
    private static final Set<String> UNITS = Set.of("cm", "kg", "%");

    MeasurementTable() {
        super(Measurement.class, MeasurementRow.class);
    }

    @Override
    protected String validate(MeasurementRow row) {
        if (row.date() == null) return "date-required";
        if (row.measure().isEmpty() || row.measure().length() > MAX_NAME_LENGTH) return "invalid-measure";
        if (!UNITS.contains(row.unit())) return "invalid-unit";
        return inRange(row.value(), 0.1, 400) ? null : "invalid-value";
    }

    @Override
    protected void copy(MeasurementRow row, Measurement e) {
        e.setDate(row.date());
        e.setMeasure(row.measure());
        e.setUnit(row.unit());
        e.setValue(row.value());
    }

    @Override
    protected MeasurementRow toRow(Measurement e) {
        return new MeasurementRow(
                e.getId(),
                e.getDate(),
                e.getMeasure(),
                e.getUnit(),
                e.getValue(),
                e.getUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
