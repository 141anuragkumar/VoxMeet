package com.VoxMeet.backend.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.UUID;

// Deliberately SEPARATE from JwtUtil (which is for logged-in user sessions).
// A participant token proves "this person is allowed inside THIS specific
// meeting room" — it carries meetingId + displayName instead of an email,
// and it's used by guests who never logged in at all.
//
// Keeping this separate from JwtUtil avoids overloading one token format
// with two different meanings — easier to reason about and explain later.
@Component
public class ParticipantTokenUtil {

    @Value("${jwt.secret}")
    private String secretKeyString;

    // A meeting participant token just needs to last roughly as long as a
    // typical meeting. 6 hours is a generous ceiling.
    private static final long PARTICIPANT_TOKEN_EXPIRY = 6L * 60 * 60 * 1000;

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secretKeyString.getBytes());
    }

    public String generateParticipantToken(UUID meetingId, String displayName) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + PARTICIPANT_TOKEN_EXPIRY);

        return Jwts.builder()
                .subject(displayName)
                .claim("meetingId", meetingId.toString())
                .issuedAt(now)
                .expiration(expiry)
                .signWith(getSigningKey())
                .compact();
    }

    public String extractDisplayName(String token) {
        return extractAllClaims(token).getSubject();
    }

    public String extractMeetingId(String token) {
        return extractAllClaims(token).get("meetingId", String.class);
    }

    public boolean isTokenValid(String token, UUID expectedMeetingId) {
        try {
            Claims claims = extractAllClaims(token);
            String meetingIdInToken = claims.get("meetingId", String.class);
            Date expiration = claims.getExpiration();
            return meetingIdInToken.equals(expectedMeetingId.toString())
                    && expiration.after(new Date());
        } catch (Exception e) {
            return false;
        }
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
