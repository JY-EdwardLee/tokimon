package com.example.chatbotpet.backend.domain.user.controller;

import com.example.chatbotpet.backend.domain.user.dto.*;
import com.example.chatbotpet.backend.domain.user.service.AuthService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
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
            description = "폼(SignupRequest) + 선택 파일(profile image)을 받아 회원 생성 후 토큰 2종을 반환합니다."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "가입 성공",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = SignupResponse.class),
                    examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "회원가입이 완료되었습니다.",
                      "data": {
                        "userId": 101,
                        "username": "dayea123",
                        "nickname": "다예",
                        "imageUrl": "https://.../profile/abcd.png?X-Amz-Signature=...",
                        "createdAt": "2025-09-12T14:00:00",
                        "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "accessTokenExpiresAt": "2025-09-12T14:30:00",
                        "refreshTokenExpiresAt": "2025-09-26T14:00:00",
                        "tokenType": "Bearer"
                      },
                      "timestamp": "2025-09-12T14:00:01"
                    }
                    """)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "검증 실패")
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @ModelAttribute SignupRequest req,
            @Parameter(
                    description = "프로필 이미지 파일",
                    content = @Content(
                            mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE,
                            schema = @Schema(type = "string", format = "binary")
                    )
            )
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
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = SignupResponse.class),
                    examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "로그인 성공",
                      "data": {
                        "userId": 101,
                        "username": "dayea123",
                        "nickname": "다예",
                        "imageUrl": "https://.../profile/abcd.png?X-Amz-Signature=...",
                        "createdAt": "2025-09-12T14:00:00",
                        "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "accessTokenExpiresAt": "2025-09-12T14:30:00",
                        "refreshTokenExpiresAt": "2025-09-26T14:00:00",
                        "tokenType": "Bearer"
                      },
                      "timestamp": "2025-09-12T14:00:03"
                    }
                    """)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "검증 실패")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "401", description = "인증 실패")
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<SignupResponse>> login(@Valid @RequestBody LoginRequest req) {
        try {
            log.info("[로그인] 요청 수신");
            SignupResponse res = authService.login(req.username(), req.password());
            return ResponseEntity.ok(ApiResponse.success(res, "로그인 성공"));
        } catch (Exception e) {
            log.error("Login Failed : {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(null);
        }
    }

    @Operation(
            summary = "액세스 토큰 재발급",
            description = "리프레시 토큰을 검증하고 토큰 2종을 재발급합니다."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "재발급 성공",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = TokenPair.class),
                    examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "토큰 재발급 완료",
                      "data": {
                        "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
                        "tokenType": "Bearer",
                        "accessTokenExpiresAt": "2025-09-12T15:30:00",
                        "refreshTokenExpiresAt": "2025-09-26T14:00:00"
                      },
                      "timestamp": "2025-09-12T14:10:00"
                    }
                    """)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "검증 실패")
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<TokenPair>> refresh(@Valid @RequestBody RefreshRequest req) {
//        log.info("[토큰재발급] 요청 수신");
        TokenPair pair = authService.rotateRefresh(req.refreshToken());
        return ResponseEntity.ok(ApiResponse.success(pair, "토큰 재발급 완료"));
    }




    @Operation(
            summary = "로그아웃",
            description = "클라이언트 측 토큰 삭제를 전제로 서버 측 세션/블랙리스트 처리 등 수행(정책에 따름)."
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "로그아웃 성공",
            content = @Content(
                    mediaType = "application/json",
                    examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "로그아웃 완료",
                      "data": null,
                      "timestamp": "2025-09-12T14:20:00"
                    }
                    """)
            )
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
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = MeResponse.class),
                    examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "사용자 정보 조회 성공 했습니다.",
                      "data": {
                        "userId": 101,
                        "username": "dayea123",
                        "nickname": "다예",
                        "imageUrl": "https://.../profile/abcd.png?X-Amz-Signature=..."
                      },
                      "timestamp": "2025-09-12T14:05:00"
                    }
                    """)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "401", description = "인증 필요")
    @GetMapping("/me")
    public ResponseEntity<?> me(Principal principal) {
        log.info("[내정보조회] 요청 수신");
        String name = principal != null ? principal.getName() : null;
        MeResponse res = authService.getMe(name);
        return ResponseEntity.ok(ApiResponse.success(res, "사용자 정보 조회 성공 했습니다."));
    }

    @Operation(
            summary = "아이디( username ) 중복 확인",
            description = "회원가입 전에 username 사용 가능 여부를 확인합니다. username은 쿼리로 넘깁니다. "
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "조회 성공",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = UsernameCheckResponse.class),
                    examples = @ExampleObject(value = """
                {
                  "success": true,
                  "message": "사용 가능 여부 확인",
                  "data": { "username": "dayea123", "available": true },
                  "timestamp": "2025-09-16T09:00:00"
                }
                """)
            )
    )
    @GetMapping("/check-username")
    public ResponseEntity<ApiResponse<UsernameCheckResponse>> checkUsername(
            @Valid @ModelAttribute UsernameCheckRequest req
    ) {
        String normalized = req.getUsername().trim();
        boolean available = authService.isUsernameAvailable(normalized);
        var data = UsernameCheckResponse.builder()
                .username(normalized)
                .available(available)
                .build();
        return ResponseEntity.ok(ApiResponse.success(data, "사용 가능 여부 확인"));
    }

    @Operation(
            summary = "닉네임 (nickname) 중복 확인",
            description = "회원가입 전에 nickname 사용 가능 여부를 확인합니다. nickname은 쿼리로 넘깁니다. "
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "조회 성공",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = NicknameCheckResponse.class),
                    examples = @ExampleObject(value = """
                {
                  "success": true,
                  "message": "사용 가능 여부 확인",
                  "data": { "nickname": "이드니형", "available": true },
                  "timestamp": "2025-09-16T09:00:00"
                }
                """)
            )
    )
    @GetMapping("/check-nickname")
    public ResponseEntity<ApiResponse<NicknameCheckResponse>> checkNickname(
            @Valid @ModelAttribute NicknameCheckRequest req
    ) {
        String normalized = req.getNickname().trim();
        boolean available = authService.isNicknameAvailable(normalized);
        var data = NicknameCheckResponse.builder()
                .nickname(normalized)
                .available(available)
                .build();
        return ResponseEntity.ok(ApiResponse.success(data, "사용 가능 여부 확인"));
    }


    @Schema(name = "UpdateMeRequest(multipart)")
    static class UpdateMeRequestSchema {
        @Schema(description = "변경할 닉네임(선택)", example = "새닉네임")
        public String nickname;

        @Schema(description = "변경할 이미지 파일(선택)", type = "string", format = "binary")
        public org.springframework.web.multipart.MultipartFile image;
    }

    @Operation(
            summary = "유저 정보 수정 ( 이미지 + 닉네임)",
            description = "multipart-form data 형태로 변경할 nickname , image를 넘깁니다 "
    )
    @io.swagger.v3.oas.annotations.parameters.RequestBody(
            required = true,
            content = @Content(
                    mediaType = MediaType.MULTIPART_FORM_DATA_VALUE,
                    schema = @Schema(implementation = UpdateMeRequestSchema.class)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "수정 성공",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = UpdateMeResponse.class),
                    examples = @ExampleObject(name = "성공 예시", value = """
                {
                  "success": true,
                  "message": "사용자 정보 수정 성공 했습니다.",
                  "data": {
                    "nickname": "새닉네임",
                    "imageUrl": "https://myapp-user-images.s3.ap-northeast-2.amazonaws.com/prod/users/101/avatar/e7b3c2....png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=604800&X-Amz-Signature=..."
                  },
                  "timestamp": "2025-09-17T10:32:21.123"
                }
                """)
            )
    )
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "검증 실패",
            content = @Content(
                    mediaType = "application/json",
                    examples = {
                            @ExampleObject(name = "닉네임 중복", value = """
                        {
                          "success": false,
                          "message": "이미 사용 중인 닉네임입니다.",
                          "data": null,
                          "timestamp": "2025-09-17T10:32:21.456"
                        }
                        """),
                            @ExampleObject(name = "이미지 용량 초과", value = """
                        {
                          "success": false,
                          "message": "최대 10MB까지 허용합니다.",
                          "data": null,
                          "timestamp": "2025-09-17T10:32:21.789"
                        }
                        """)
                    }
            )
    )
    @PutMapping(value = "/me", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateMe(
            Principal principal,
            @RequestPart(value = "nickname", required = false) String nickname,
            @RequestPart(value = "image", required = false) MultipartFile image
    ) {
        String username = principal.getName();
        UpdateMeResponse data = authService.updateMe(username,nickname,image);

        return ResponseEntity.ok(
                ApiResponse.<UpdateMeResponse>builder()
                        .success(true)
                        .message("사용자 정보 수정 성공 했습니다.")
                        .data(data)
                        .build()
        );
    }
}
