package com.VoxMeet.backend.repository;

import com.VoxMeet.backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

// Spring Data JPA auto-generates the implementation of this interface at runtime.
// We just declare the methods we need using its naming convention.
public interface UserRepository extends JpaRepository<User, UUID> {

    // Spring reads "findByEmail" and auto-generates:
    //   SELECT * FROM users WHERE email = ?
    Optional<User> findByEmail(String email);

    // Used to check "does this email already exist" before signup
    boolean existsByEmail(String email);
}
