package com.sricare.backend.controller;

import com.sricare.backend.dto.AuthResponse;
import com.sricare.backend.model.User;
import com.sricare.backend.repository.UserRepository;
import com.sricare.backend.security.JwtUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class GoogleAuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtUtil jwtUtil;

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@RequestBody Map<String, String> body) {
        String googleId = body.get("googleId");
        String email = body.get("email");
        String name = body.get("name");
        String role = body.get("role");

        if (googleId == null || email == null) {
            return ResponseEntity.badRequest().body("Google id and email are required.");
        }

        if (role == null || (!role.equals("PATIENT") && !role.equals("DONOR"))) {
            return ResponseEntity.badRequest().body("Google sign-in is only available for Patient and Donor roles.");
        }

        var existing = userRepository.findByGoogleId(googleId);
        if (existing.isPresent()) {
            User user = existing.get();
            String token = jwtUtil.generateToken(user.getEmail(), user.getRole());
            return ResponseEntity.ok(new AuthResponse(token, user.getEmail(), user.getRole(), user.getLinkedId()));
        }

        var byEmail = userRepository.findByEmail(email);
        if (byEmail.isPresent()) {
            User user = byEmail.get();
            if (!user.getRole().equals("PATIENT") && !user.getRole().equals("DONOR")) {
                return ResponseEntity.badRequest().body("Google sign-in is only available for Patient and Donor roles.");
            }
            user.setGoogleId(googleId);
            user.setProvider("GOOGLE");
            userRepository.save(user);
            String token = jwtUtil.generateToken(user.getEmail(), user.getRole());
            return ResponseEntity.ok(new AuthResponse(token, user.getEmail(), user.getRole(), user.getLinkedId()));
        }

        User user = new User();
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode("google-" + googleId));
        user.setRole(role);
        user.setGoogleId(googleId);
        user.setProvider("GOOGLE");
        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole());
        return ResponseEntity.ok(new AuthResponse(token, user.getEmail(), user.getRole(), user.getLinkedId()));
    }
}
