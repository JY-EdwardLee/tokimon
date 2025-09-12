package com.example.chatbotpet.backend.domain.user.controller;

import com.example.chatbotpet.backend.domain.user.dto.*;
import com.example.chatbotpet.backend.domain.user.service.AuthService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.*;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;

@Tag(name = "Auth", description = "회원가입/로그인/토큰/내정보 API")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final AuthService authService;

    @Operation(
            summary = "회원가입 + 즉시 로그인",
            description = "폼 필드(SignupRequest) + 선택 파일(profile image)을 받아 회원을 생성하고 토큰 2종을 함께 반환합니다."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "가입 성공",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = SignupResponse.class))
    )
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @ModelAttribute SignupRequest req,
            @Parameter(description = "프로필 이미지 파일", content = @Content(mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE))
            @RequestPart(value = "image", required = false) MultipartFile profileImage
    ) {
        log.info("[회원가입] 요청 수신");
        SignupResponse res = authService.signup(req, profileImage);
        return ResponseEntity.ok(ApiResponse.success(res, "회원가입이 완료되었습니다."));
    }

    @Operation(
            summary = "로그인",
            description = "아이디/비밀번호로 로그인하고 액세스/리프레시 토큰을 발급합니다."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "로그인 성공",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = SignupResponse.class))
    )
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<SignupResponse>> login(@Valid @RequestBody LoginRequest req) {
        log.info("[로그인] 요청 수신");
        SignupResponse res = authService.login(req.username(), req.password());
        return ResponseEntity.ok(ApiResponse.success(res, "로그인 성공"));
    }

    @Operation(
            summary = "액세스 토큰 재발급",
            description = "리프레시 토큰을 검증하고 토큰 2종을 재발급합니다."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "재발급 성공",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = TokenPair.class))
    )
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<TokenPair>> refresh(@Valid @RequestBody RefreshRequest req) {
        log.info("[토큰재발급] 요청 수신");
        TokenPair pair = authService.rotateRefresh(req.refreshToken());
        return ResponseEntity.ok(ApiResponse.success(pair, "토큰 재발급 완료"));
    }

    @Operation(
            summary = "로그아웃",
            description = "클라이언트 측 토큰 삭제를 전제로 서버 측 세션/블랙리스트 처리 등 수행(필요 정책에 따름)."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "로그아웃 성공"
    )
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout() {
        log.info("[로그아웃] 요청 수신");
        return ResponseEntity.ok(ApiResponse.success(null, "로그아웃 완료"));
    }

    @Operation(
            summary = "내 정보 조회",
            description = "JWT 인증 필요. 사용자 프로필과 Presigned 이미지 URL을 반환합니다."
    )
    @SecurityRequirement(name = "bearerAuth")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "조회 성공",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = MeResponse.class))
    )
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<MeResponse>> me(Principal principal) {
        log.info("[내정보조회] 요청 수신");
        String name = principal != null ? principal.getName() : null;
        MeResponse res = authService.getMe(name);
        return ResponseEntity.ok(ApiResponse.success(res, "사용자 정보 조회 성공 했습니다."));
    }
}
