package com.sricare.backend.dto;

import lombok.Data;

@Data
public class PasswordResetRequest {
    private String email;
    private String token;
    private String newPassword;
    private String securityAnswer; // optional, only used by the security-question flow
}