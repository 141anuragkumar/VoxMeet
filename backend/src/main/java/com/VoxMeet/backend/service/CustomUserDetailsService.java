package com.VoxMeet.backend.service;

import com.VoxMeet.backend.entity.User;
import com.VoxMeet.backend.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Collections;

// Spring Security needs a standard way to load "who is this user" during
// authentication. This class bridges OUR User entity to Spring Security's
// own UserDetails interface. We use email as the "username" everywhere.
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("No user found with email: " + email));

        // We're not using roles/authorities yet, so we pass an empty list.
        // org.springframework.security.core.userdetails.User is Spring's
        // built-in UserDetails implementation — not to be confused with our
        // own entity.User.
        return org.springframework.security.core.userdetails.User
                .withUsername(user.getEmail())
                .password(user.getPassword()) // already BCrypt-hashed
                .authorities(Collections.emptyList())
                .build();
    }
}
