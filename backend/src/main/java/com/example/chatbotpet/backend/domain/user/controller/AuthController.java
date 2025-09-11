package com.example.chatbotpet.backend.domain.user.controller;

import com.example.chatbotpet.backend.domain.user.dto.*;
import com.example.chatbotpet.backend.domain.user.service.AuthService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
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
            @RequestPart(value = "profileImage", required = false) MultipartFile profileImage
    ) {
        SignupResponse res = authService.signup(req, profileImage);

        return ResponseEntity.ok(ApiResponse.success(res, "회원가입이 완료되었습니다."));
    }

    /** 로그인 */
    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> login(
            @Valid @RequestBody LoginRequest req

      ) {
        SignupResponse res = authService.login(req.username(), req.password());

        return ResponseEntity.ok(ApiResponse.success(res, "로그인 성공"));
    }

    /** 액세스 토큰 재발급 (JSON 바디로 refreshToken 전달) */
    @PostMapping(value = "/refresh", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TokenPair>> refresh(@Valid @RequestBody RefreshRequest req) {
        TokenPair pair = authService.rotateRefresh(req.refreshToken());
        return ResponseEntity.ok(ApiResponse.success(pair, "토큰 재발급 완료"));
    }

    /** 로그아웃 (서버 저장소의 refresh 무효화) */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @RequestBody(required = false) RefreshRequest req
    ) {
        if (req != null && req.refreshToken() != null && !req.refreshToken().isBlank()) {
            authService.invalidateRefresh(req.refreshToken());
        } else {
            // @AuthenticationPrincipal 쓰는 방식이면 현재 유저 기준 일괄 무효화로 구현
            authService.invalidateAllForCurrentUser();
        }
        return ResponseEntity.ok(ApiResponse.success(null, "로그아웃 완료"));
    }
}



