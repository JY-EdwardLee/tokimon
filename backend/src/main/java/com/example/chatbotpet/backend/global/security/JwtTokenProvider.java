package com.example.chatbotpet.backend.global.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.Key;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Date;

@Component
public class JwtTokenProvider {

    private final Key key;
    private final long accessExpiration;
    private final long refreshExpiration;

    public JwtTokenProvider(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.access-expiration}") long accessExpiration,
            @Value("${jwt.refresh-expiration}") long refreshExpiration
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
        this.accessExpiration = accessExpiration;
        this.refreshExpiration = refreshExpiration;
    }

    public String generateAccessToken(Long userId, String username) {
        return buildToken(userId, username, accessExpiration, "access"); // ✅ typ 지정
    }

    public String generateRefreshToken(Long userId, String username) {
        return buildToken(userId, username, refreshExpiration, "refresh"); // ✅ typ 지정
    }

    private String buildToken(Long userId, String username, long expireMillis, String typ) {
        Instant now = Instant.now();
        Instant exp = now.plusMillis(expireMillis);

        return Jwts.builder()
                .setSubject(username)
                .claim("userId", userId)
                .claim("typ", typ) // ✅ 미정의 변수 오류 해결
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(exp))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    private Claims parse(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    public boolean validateToken(String token) {
        try {
            parse(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    // ✅ 접근 토큰만 허용하고 싶을 때 사용 (필터에서 이걸 쓰게 할 것)
    public boolean validateAccessToken(String token) {
        if (!validateToken(token)) return false;
        String typ = parse(token).get("typ", String.class);
        return "access".equals(typ);
    }

    public boolean validateRefreshToken(String token) {
        try {
            Claims c = parse(token);
            String typ = c.get("typ", String.class);
            return "refresh".equals(typ);
        } catch (Exception e) {
            return false;
        }
    }

    public String getUsername(String token) {
        return parse(token).getSubject();
    }

    public Long getUserId(String token) {
        Object v = parse(token).get("userId");
        if (v instanceof Integer i) return i.longValue();
        if (v instanceof Long l) return l;
        if (v instanceof String s) return Long.parseLong(s);
        throw new IllegalArgumentException("userId claim이 올바르지 않습니다.");
    }

    public LocalDateTime getAccessTokenExpiry(String token) {
        return LocalDateTime.ofInstant(parse(token).getExpiration().toInstant(), ZoneId.systemDefault());
    }

    public LocalDateTime getRefreshTokenExpiry(String token) {
        return LocalDateTime.ofInstant(parse(token).getExpiration().toInstant(), ZoneId.systemDefault());
    }
}
