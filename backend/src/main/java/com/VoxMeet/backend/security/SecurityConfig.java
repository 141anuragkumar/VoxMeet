package com.VoxMeet.backend.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

// This is the master switch-board for Spring Security.
// Key decisions explained here because you'll be asked about these in viva:
//
// 1. STATELESS sessions: the server never stores "who is logged in" itself.
//    Every request must carry its own JWT proving who it is. This is what
//    lets us scale horizontally later (any server instance can handle any
//    request, no shared session store needed).
//
// 2. CSRF disabled: CSRF protection matters for cookie-based browser
//    sessions. Since we use a Bearer token in a header (not an auto-sent
//    cookie), CSRF attacks don't apply the same way here.
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;

    public SecurityConfig(JwtAuthFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        // BCrypt automatically salts each password and is intentionally slow,
        // which makes brute-force attacks on stolen password hashes harder.
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public DaoAuthenticationProvider authenticationProvider(
            org.springframework.security.core.userdetails.UserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder
    ) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session ->
                session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // Signup and login must be reachable WITHOUT a token
                // (that's literally the point of these endpoints)

                .requestMatchers("/api/auth/signup", "/api/auth/login").permitAll()
                // Everything else requires a valid JWT
                .anyRequest().authenticated()
                    
                
            
            )
            // Our filter runs BEFORE Spring's default username/password filter,
            // since we're not using that flow at all — only JWT.
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
