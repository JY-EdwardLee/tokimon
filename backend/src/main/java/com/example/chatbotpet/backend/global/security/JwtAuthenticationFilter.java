package com.example.chatbotpet.backend.global.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Slf4j
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider) {
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {

        final String uri = request.getRequestURI();
        final String method = request.getMethod();
        final String header = request.getHeader("Authorization");

        // 1) 요청 기본 정보
//        log.info("[JWT] {} {} - start", method, uri);
//        log.info("[JWT] Authorization header: {}", header != null ? maskBearer(header) : "null");

        try {
            if (StringUtils.hasText(header) && header.startsWith("Bearer ")) {
                String token = header.substring(7);

                // 2) 토큰 유효성
                boolean valid = jwtTokenProvider.validateAccessToken(token);
                if (!valid) {
//                    log.warn("[JWT] ❌ validateAccessToken=false (typ!=access, 만료, 시그니처 불일치 등)");
                } else {
                    String username = jwtTokenProvider.getUsername(token);
//                    log.info("[JWT] ✅ access token OK, sub(username)='{}'", username);

                    // 3) SecurityContext 주입
                    var auth = new UsernamePasswordAuthenticationToken(username, null, List.of());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);

//                    log.info("[JWT] SecurityContext set. principal='{}', authorities={}",
//                            auth.getName(), auth.getAuthorities());
                }
            } else {
//                log.warn("[JWT] Authorization 헤더 없음 또는 Bearer 형식 아님");
            }
        } catch (Exception e) {
//            log.error("[JWT] 토큰 처리 중 예외: {}", e.getMessage(), e);
            // 예외는 삼키고 다음 필터로 넘겨서, 컨트롤러/예외핸들러에서 401/403 처리
        }

        // 4) 체인 진행
        chain.doFilter(request, response);

        // 5) 요청 종료 로그
        var ctxAuth = SecurityContextHolder.getContext().getAuthentication();
        String ctxPrincipal = (ctxAuth == null) ? "null" : String.valueOf(ctxAuth.getName());
//        log.info("[JWT] {} {} - end (context principal={})", method, uri, ctxPrincipal);
    }

    // 토큰 전체가 로그에 찍히지 않도록 마스킹
    private String maskBearer(String header) {
        try {
            if (header == null || !header.startsWith("Bearer ")) return header;
            String token = header.substring(7);
            int len = token.length();
            if (len <= 16) return "Bearer ****";
            return "Bearer " + token.substring(0, 10) + "...(masked)..." + token.substring(len - 6);
        } catch (Exception ignored) {
            return "Bearer ****";
        }
    }
}
