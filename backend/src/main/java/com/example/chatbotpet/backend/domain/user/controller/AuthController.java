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

import java.security.Principal;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    /** 회원가입 + 즉시 로그인 */
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SignupResponse>> signup(
            @Valid @ModelAttribute SignupRequest req,
            @RequestPart(value = "image", required = false) MultipartFile profileImage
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

    /** 로그아웃 */
    @PostMapping(value = "/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
    ) {
        return ResponseEntity.ok(ApiResponse.success(null, "로그아웃 완료"));
    }

    /** 내 정보 조회 **/
    @GetMapping(value ="/me")
    public ResponseEntity<ApiResponse<MeResponse>> me(Principal principal) {
        MeResponse res = authService.getMe(principal.getName()); // username
        return ResponseEntity.ok(ApiResponse.success(res, "사용자 정보 조회 성공 했습니다."));
    }
//
//    /** 내 정보 수정 **/
//    @PutMapping(value = "/me", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
//    public ResponseEntity<ApiResponse<MeResponse>> updateMe(
//            Principal principal,
//            @Valid @ModelAttribute UpdateMeRequest req,
//            @RequestPart(value = "image", required = false) MultipartFile image
//    ) {
//        MeResponse res = authService.updateMe(principal.getName(), req, image);
//        return ResponseEntity.ok(ApiResponse.success(res, "사용자 정보 수정 성공 했습니다."));
//    }
}



