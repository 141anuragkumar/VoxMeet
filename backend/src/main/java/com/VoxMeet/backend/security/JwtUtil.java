package com.VoxMeet.backend.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.function.Function;

// This class is the ONLY place in the app that creates or reads JWT tokens.
// Keeping all JWT logic in one class makes it easy to explain in viva
// and easy to change later (e.g. switch signing algorithm).
@Component
public class JwtUtil {

    // The secret key used to SIGN tokens. Anyone with this key could forge
    // a valid token, so it must never be committed to GitHub in real projects
    // (for this project, application.properties is fine, but mention this
    // tradeoff in your report).
    @Value("${jwt.secret}")
    private String secretKeyString;

    // 30 minutes, in milliseconds
    private static final long ACCESS_TOKEN_EXPIRY = 30 * 60 * 1000;

    // 7 days, in milliseconds
    private static final long REFRESH_TOKEN_EXPIRY = 7L * 24 * 60 * 60 * 1000;

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secretKeyString.getBytes());
    }

    // Creates a short-lived token used to authenticate normal API requests
    public String generateAccessToken(String email) {
        return buildToken(email, ACCESS_TOKEN_EXPIRY);
    }

    // Creates a long-lived token used only to obtain a new access token later
    public String generateRefreshToken(String email) {
        return buildToken(email, REFRESH_TOKEN_EXPIRY);
    }

    private String buildToken(String email, long expiryMillis) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expiryMillis);

        return Jwts.builder()
                .subject(email)          // "who this token belongs to"
                .issuedAt(now)
                .expiration(expiry)
                .signWith(getSigningKey())
                .compact();
    }

    // Pulls the email out of a token (the "subject" claim)
    public String extractEmail(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    private <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    private Claims extractAllClaims(String token) {
        // If the token was tampered with or the signature doesn't match,
        // this throws an exception automatically — that's what protects us.
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenValid(String token, String expectedEmail) {
        try {
            String email = extractEmail(token);
            return email.equals(expectedEmail) && !isTokenExpired(token);
        } catch (Exception e) {
            // Any parsing/signature error = treat token as invalid
            return false;
        }
    }

    private boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }
}
