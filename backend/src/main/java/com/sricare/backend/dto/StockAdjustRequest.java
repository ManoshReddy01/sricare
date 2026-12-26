package com.sricare.backend.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class StockAdjustRequest {
    private String bloodGroup;
    private Integer unitsChange;
    private LocalDate expiryDate;
}
