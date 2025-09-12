package com.example.chatbotpet.backend.domain.user.controller;

import com.example.chatbotpet.backend.domain.user.dto.*;
import com.example.chatbotpet.backend.domain.user.service.AuthService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final AuthService authService;

    /** 회원가입 + 즉시 로그인 */
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @ModelAttribute SignupRequest req,
            @RequestPart(value = "image", required = false) MultipartFile profileImage
    ) {
        log.info("[회원가입] 요청 수신");
        if (profileImage != null && !profileImage.isEmpty()) {
            log.debug("[회원가입] 프로필 이미지 업로드 요청 감지");
        }

        try {
            SignupResponse res = authService.signup(req, profileImage);
            log.info("[회원가입] 처리 완료");
            return ResponseEntity.ok(ApiResponse.success(res, "회원가입이 완료되었습니다."));
        } catch (IllegalArgumentException e) {
            log.warn("[회원가입] 실패: 입력값 검증 오류");
            throw e;
        } catch (Exception e) {
            log.error("[회원가입] 실패: 서버 내부 오류", e);
            throw e;
        }
    }

    /** 로그인 */
    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> login(@Valid @RequestBody LoginRequest req) {
        log.info("[로그인] 요청 수신");

        try {
            SignupResponse res = authService.login(req.username(), req.password()); // 비밀번호는 로그로 출력하지 않음
            log.info("[로그인] 성공");
            log.debug("[로그인] 토큰 발급 완료");
            return ResponseEntity.ok(ApiResponse.success(res, "로그인 성공"));
        } catch (IllegalArgumentException e) {
            log.warn("[로그인] 실패: 인증 또는 검증 오류");
            throw e;
        } catch (Exception e) {
            log.error("[로그인] 실패: 서버 내부 오류", e);
            throw e;
        }
    }

    /** 액세스 토큰 재발급 (JSON 바디로 refreshToken 전달) */
    @PostMapping(value = "/refresh", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TokenPair>> refresh(@Valid @RequestBody RefreshRequest req) {
        log.info("[토큰재발급] 요청 수신");

        try {
            TokenPair pair = authService.rotateRefresh(req.refreshToken());
            log.info("[토큰재발급] 성공");
            return ResponseEntity.ok(ApiResponse.success(pair, "토큰 재발급 완료"));
        } catch (IllegalArgumentException e) {
            log.warn("[토큰재발급] 실패: 검증 오류");
            throw e;
        } catch (Exception e) {
            log.error("[토큰재발급] 실패: 서버 내부 오류", e);
            throw e;
        }
    }

    /** 로그아웃 */
    @PostMapping(value = "/logout")
    public ResponseEntity<ApiResponse<Void>> logout() {
        log.info("[로그아웃] 요청 수신");
        log.info("[로그아웃] 처리 완료");
        return ResponseEntity.ok(ApiResponse.success(null, "로그아웃 완료"));
    }

    /** 내 정보 조회 **/
    @GetMapping(value ="/me")
    public ResponseEntity<ApiResponse<MeResponse>> me(Principal principal) {
        log.info("[내정보조회] 요청 수신");

        try {
            String name = principal != null ? principal.getName() : null;
            MeResponse res = authService.getMe(name);
            log.info("[내정보조회] 성공");
            return ResponseEntity.ok(ApiResponse.success(res, "사용자 정보 조회 성공 했습니다."));
        } catch (IllegalArgumentException e) {
            log.warn("[내정보조회] 실패: 검증 오류");
            throw e;
        } catch (Exception e) {
            log.error("[내정보조회] 실패: 서버 내부 오류", e);
            throw e;
        }
    }
}
