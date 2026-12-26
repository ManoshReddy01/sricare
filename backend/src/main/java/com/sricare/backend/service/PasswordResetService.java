package com.sricare.backend.service;

import com.sricare.backend.dto.PasswordResetRequest;
import com.sricare.backend.model.User;
import com.sricare.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

@Service
public class PasswordResetService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Transactional
    public String requestReset(String email) {
        return userRepository.findByEmail(email).map(user -> {
            String token = generateToken();
            user.setResetToken(token);
            user.setResetTokenExpiry(LocalDateTime.now().plusHours(1));
            userRepository.save(user);
            return token;
        }).orElse(null);
    }

    @Transactional
    public boolean resetPassword(PasswordResetRequest req) {
        if (req.getNewPassword() == null || req.getNewPassword().length() < 6) return false;
        return userRepository.findByEmail(req.getEmail()).map(user -> {
            if (!user.isResetTokenValid(req.getToken())) return false;
            user.setPassword(passwordEncoder.encode(req.getNewPassword()));
            user.setResetToken(null);
            user.setResetTokenExpiry(null);
            userRepository.save(user);
            return true;
        }).orElse(false);
    }

    private String generateToken() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes).replaceAll("[^A-Za-z0-9]", "").substring(0, 28);
    }
}
