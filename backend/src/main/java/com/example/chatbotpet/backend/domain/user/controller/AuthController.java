package com.example.chatbotpet.backend.domain.user.controller;

import com.example.chatbotpet.backend.domain.user.dto.SignupRequest;
import com.example.chatbotpet.backend.domain.user.dto.SignupResponse;
import com.example.chatbotpet.backend.domain.user.service.AuthService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    /** 회원가입 + 즉시 로그인 */
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @ModelAttribute SignupRequest req,
            @RequestPart(value = "profileImage", required = false) MultipartFile profileImage,
            HttpServletResponse response
    ) {
        SignupResponse signupResponse = authService.signup(req, profileImage);

        // refreshToken은 쿠키에 넣어주고, 응답 바디에는 accessToken만 내려감
        attachRefreshCookie(response, signupResponse.refreshToken());

        // refreshToken은 DTO에서 제거하거나 null로 내려도 됨
        SignupResponse body = signupResponse.withoutRefresh();

        return ResponseEntity.ok(ApiResponse.success(body, "회원가입이 완료되었습니다."));
    }

    /** 로그인 */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<SignupResponse>> login(
            @RequestParam String username,
            @RequestParam String password,
            HttpServletResponse response
    ) {
        SignupResponse loginResponse = authService.login(username, password);

        attachRefreshCookie(response, loginResponse.refreshToken());
        SignupResponse body = loginResponse.withoutRefresh();

        return ResponseEntity.ok(ApiResponse.success(body, "로그인 성공"));
    }

    /** 액세스 토큰 재발급 */
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<String>> refresh(
            @CookieValue(value = "refresh_token", required = false) String refreshToken,
            HttpServletResponse response
    ) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return ResponseEntity.badRequest().body(ApiResponse.error("리프레시 토큰이 없습니다."));
        }

        var pair = authService.rotateRefresh(refreshToken);
        attachRefreshCookie(response, pair.refreshToken());

        return ResponseEntity.ok(ApiResponse.success(pair.accessToken(), "토큰 재발급 완료"));
    }

    /** 로그아웃 */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletResponse response) {
        clearRefreshCookie(response);
        return ResponseEntity.ok(ApiResponse.success(null, "로그아웃 완료"));
    }

    // --- helpers ---
    private void attachRefreshCookie(HttpServletResponse response, String token) {
        int maxAge = 60 * 60 * 24 * 14; // 14일

        // 🔒 배포(HTTPS, 다른 도메인에서 써야 하는 SPA)면 Secure + SameSite=None 권장
        // 로컬 개발만 Lax로 써도 됨
        boolean isProd = true; // 프로퍼티로 빼도 됨

        String attrs = "HttpOnly; Path=/; Max-Age=" + maxAge
                + (isProd ? "; Secure; SameSite=None" : "; SameSite=Lax");

        response.addHeader("Set-Cookie", "refresh_token=" + token + "; " + attrs);
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        response.addHeader("Set-Cookie", "refresh_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
    }

}
