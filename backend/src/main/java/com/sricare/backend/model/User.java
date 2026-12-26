package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long userId;

    @Column(unique = true)
    private String email;

    private String password;

    private String role;

    @Column(name = "linked_id")
    private Long linkedId;

    @Column(name = "reset_token")
    private String resetToken;

    @Column(name = "reset_token_expiry")
    private LocalDateTime resetTokenExpiry;

    @Column(name = "google_id")
    private String googleId;

    @Column(name = "provider")
    private String provider;

    public boolean isResetTokenValid(String token) {
        return token != null
                && token.equals(resetToken)
                && resetTokenExpiry != null
                && resetTokenExpiry.isAfter(LocalDateTime.now());
    }
}
