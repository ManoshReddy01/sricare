package com.sricare.backend.dto;

import lombok.Data;

@Data
public class CampForwardRequest {
    private Long campId;
    private Long postedBy;
    private String message;
}
