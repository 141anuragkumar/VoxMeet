package com.VoxMeet.backend.controller;

import com.VoxMeet.backend.dto.AuthResponse;
import com.VoxMeet.backend.dto.LoginRequest;
import com.VoxMeet.backend.dto.SignupRequest;
import com.VoxMeet.backend.entity.User;
import com.VoxMeet.backend.repository.UserRepository;
import com.VoxMeet.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    public AuthController(AuthService authService, UserRepository userRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
    }

    // PUBLIC endpoint (see SecurityConfig — signup/login are permitAll)
    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signup(@Valid @RequestBody SignupRequest request) {
        AuthResponse response = authService.signup(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // PUBLIC endpoint
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    // PROTECTED endpoint — JwtAuthFilter must have already validated the
    // token and populated the SecurityContext for this to work.
    // `Authentication` here is injected by Spring Security automatically.
    @GetMapping("/me")
    public ResponseEntity<Map<String, String>> me(Authentication authentication) {
        // authentication.getName() returns the "username" we set in
        // CustomUserDetailsService — which is the user's email.
        String email = authentication.getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Map<String, String> body = new HashMap<>();
        body.put("id", user.getId().toString());
        body.put("name", user.getName());
        body.put("email", user.getEmail());
        return ResponseEntity.ok(body);
    }

    // Handles the "Email already registered" / "Invalid email or password"
    // errors thrown from AuthService, and turns them into clean 400 responses
    // instead of a raw 500 stack trace.
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(IllegalArgumentException ex) {
        Map<String, String> error = new HashMap<>();
        error.put("error", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
    }
}
