package com.example.chatbotpet.backend.domain.monster.controller;

import com.example.chatbotpet.backend.domain.monster.dto.CreateUserMonsterRequest;
import com.example.chatbotpet.backend.domain.monster.dto.CreateUserMonsterResponse;
import com.example.chatbotpet.backend.domain.monster.service.MonsterService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/monsters")
@RequiredArgsConstructor
@Tag(name = "Monster API", description = "몬스터 관련 API (생성, 조회, 수정 등)")
public class MonsterController {

    private final MonsterService monsterService;

    @Operation(
            summary = "몬스터 생성",
            description = "로그인한 사용자가 새로운 몬스터를 생성합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "몬스터 생성 성공",
                            content = @Content(schema = @Schema(implementation = CreateUserMonsterResponse.class))
                    ),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "400",
                            description = "잘못된 요청"
                    ),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "403",
                            description = "권한 없음"
                    )
            }
    )
    @PostMapping
    public ResponseEntity<ApiResponse<CreateUserMonsterResponse>> create(
            @Valid @RequestBody CreateUserMonsterRequest req,
            Principal principal
    ) {
        String username = principal.getName();
        CreateUserMonsterResponse data = monsterService.create(username, req);

        return ResponseEntity.ok(
                ApiResponse.<CreateUserMonsterResponse>builder()
                        .success(true)
                        .message("몬스터 생성 성공")
                        .data(data)
                        .timestamp(LocalDateTime.now())
                        .build()
        );
    }
}
