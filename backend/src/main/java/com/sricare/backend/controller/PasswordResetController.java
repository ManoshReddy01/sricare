package com.sricare.backend.controller;

import com.sricare.backend.dto.PasswordResetRequest;
import com.sricare.backend.service.PasswordResetService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class PasswordResetController {

    @Autowired
    private PasswordResetService passwordResetService;

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        if (email == null || email.isBlank()) {
            return ResponseEntity.badRequest().body("Enter your email address.");
        }
        String token = passwordResetService.requestReset(email);
        if (token == null) {
            return ResponseEntity.ok(Map.of("message",
                    "If that email is registered, a reset link has been sent. Check your inbox."));
        }
        Map<String, Object> resp = new HashMap<>();
        resp.put("token", token);
        resp.put("message", "Reset token generated (shown here because no email server is connected).");
        resp.put("email", email);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody PasswordResetRequest req) {
        if (req.getEmail() == null || req.getToken() == null || req.getNewPassword() == null) {
            return ResponseEntity.badRequest().body("Email, token and new password are required.");
        }
        if (req.getNewPassword().length() < 6) {
            return ResponseEntity.badRequest().body("New password must be at least 6 characters.");
        }
        boolean ok = passwordResetService.resetPassword(req);
        if (!ok) {
            return ResponseEntity.badRequest().body("Reset link is invalid or has expired. Request a new one.");
        }
        return ResponseEntity.ok(Map.of("message", "Your password has been updated. You can log in now."));
    }
}
