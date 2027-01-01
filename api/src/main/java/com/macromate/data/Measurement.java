package com.macromate.data;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** One body measurement on a day. The weight has its own table, because the targets and the goal use it. */
@Getter
@Setter
@Entity
@Table(name = "measurements")
public class Measurement extends PersonalEntity {
    private LocalDate date;
    /** "waist", or the name someone gave to a measure of their own. */
    private String measure;
    private String unit;
    private double value;
}
