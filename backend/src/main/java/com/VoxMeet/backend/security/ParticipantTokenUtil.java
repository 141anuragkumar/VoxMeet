package com.VoxMeet.backend.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.UUID;

// UPDATED for live-translate: the participant token now carries a
// "spokenLanguage" claim alongside displayName and meetingId. This is the
// single source of truth other participants rely on to know what
// language to translate FROM for this person's audio — set once at join
// time, never re-asked during the call.
@Component
public class ParticipantTokenUtil {

    @Value("${jwt.secret}")
    private String secretKeyString;

    private static final long PARTICIPANT_TOKEN_EXPIRY = 6L * 60 * 60 * 1000;

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secretKeyString.getBytes());
    }

    public String generateParticipantToken(UUID meetingId, String displayName, String spokenLanguageCode) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + PARTICIPANT_TOKEN_EXPIRY);

        return Jwts.builder()
                .subject(displayName)
                .claim("meetingId", meetingId.toString())
                .claim("spokenLanguage", spokenLanguageCode)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(getSigningKey())
                .compact();
    }

    public String extractDisplayName(String token) {
        return extractAllClaims(token).getSubject();
    }

    public String extractSpokenLanguage(String token) {
        return extractAllClaims(token).get("spokenLanguage", String.class);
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
