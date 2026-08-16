package com.VoxMeet.backend.service;

import com.VoxMeet.backend.dto.AuthResponse;
import com.VoxMeet.backend.dto.LoginRequest;
import com.VoxMeet.backend.dto.SignupRequest;
import com.VoxMeet.backend.entity.User;
import com.VoxMeet.backend.repository.UserRepository;
import com.VoxMeet.backend.security.JwtUtil;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

// This is where the actual business logic lives. Controllers stay "thin"
// (just receive HTTP requests and call this) — this separation makes the
// code easier to test and easier to explain in viva.
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    public AuthResponse signup(SignupRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            // Caught by the GlobalExceptionHandler-style block in the controller
            throw new IllegalArgumentException("Email is already registered");
        }

        // Hash the password BEFORE saving — the raw password never touches the DB
        String hashedPassword = passwordEncoder.encode(request.getPassword());

        User user = new User(request.getName(), request.getEmail(), hashedPassword);
        userRepository.save(user);

        return buildAuthResponse(user);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        // matches() compares the raw password against the stored BCrypt hash
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            // Deliberately the SAME error message as "user not found" above.
            // This stops attackers from figuring out which emails are registered.
            throw new IllegalArgumentException("Invalid email or password");
        }

        return buildAuthResponse(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        String accessToken = jwtUtil.generateAccessToken(user.getEmail());
        String refreshToken = jwtUtil.generateRefreshToken(user.getEmail());
        return new AuthResponse(accessToken, refreshToken, user.getName(), user.getEmail());
    }
}
