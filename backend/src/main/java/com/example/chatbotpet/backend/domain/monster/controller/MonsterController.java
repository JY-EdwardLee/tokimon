package com.example.chatbotpet.backend.domain.monster.controller;

import com.example.chatbotpet.backend.domain.monster.dto.*;
import com.example.chatbotpet.backend.domain.monster.service.MonsterService;
import com.example.chatbotpet.backend.global.response.ApiResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.Parameter;


import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.List;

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

    @Operation(
            summary = "내 몬스터 전체 목록 조회",
            description = "로그인한 사용자의 몬스터 리스트를 조회합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "조회 성공",
                            content = @Content(
                                    mediaType = "application/json",
                                    schema = @Schema(implementation = GetMonsterListResponse.class), // ← data 배열 스키마
                                    examples = @ExampleObject(value = """
                {
                  "success": true,
                  "message": "내 몬스터 조회를 성공했습니다",
                  "data": [
                    {
                      "userMonsterId": 1,
                      "monsterName": "마루",
                      "type": 4,
                      "level": 0,
                      "isRepcharacter": true,
                      "createdAt": "2025-09-13T17:11:49.055482"
                    },
                    {
                      "userMonsterId": 2,
                      "monsterName": "금동",
                      "type": 1,
                      "level": 0,
                      "isRepcharacter": false,
                      "createdAt": "2025-09-14T11:36:42.79732"
                    }
                  ],
                  "timestamp": "2025-09-14T11:36:55.0680066"
                }
                """)
                            )
                    )
            }
    )
    @GetMapping
    public ResponseEntity<ApiResponse<List<GetMonsterListResponse>>> listMyMonsters(Principal principal){
        String username = principal.getName();

        List<GetMonsterListResponse> data = monsterService.listMyMonsters(username);

        return ResponseEntity.ok(
                ApiResponse.<List<GetMonsterListResponse>>builder()
                        .success(true)
                        .message("내 몬스터 조회를 성공했습니다")
                        .data(data)
                        .timestamp(LocalDateTime.now())
                        .build()
        );
    }

    @Operation(
            summary = "내 특정 몬스터 상세 정보 조회",
            description = "로그인한 사용자의 특정 몬스터 상세정보를 조회합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "조회 성공",
                            content = @Content(
                                    mediaType = "application/json",
                                    schema = @Schema(implementation = MonsterDetailResponse.class), // ← data 배열 스키마
                                    examples = @ExampleObject(value = """
                            {
                                "success": true,
                                "message": "몬스터 상세 조회 성공했습니다",
                                "data": {
                                    "monsterName": "마루",
                                    "level": 0,
                                    "speechStyle": 1,
                                    "affection": 0,
                                    "type" : 1,
                                    "wins": 0,
                                    "defeats": 0,
                                    "createdAt": "2025-09-13T17:11:49.055482"
                                },
                                "timestamp": "2025-09-15T10:12:50.0983843"
                            }
                """)
                            )
                    )
            }
    )
    @GetMapping("/{userMonsterId}")
    public ResponseEntity<ApiResponse<MonsterDetailResponse>> getDetail(
            @PathVariable Long userMonsterId,
            Principal principal
    ){
        String username = principal.getName();
        MonsterDetailResponse data = monsterService.getDetail(username, userMonsterId);
        return ResponseEntity.ok(
                ApiResponse.<MonsterDetailResponse>builder()
                        .success(true)
                        .message("몬스터 상세 조회 성공했습니다")
                        .data(data)
                        .timestamp(java.time.LocalDateTime.now())
                        .build()
            );
    }


    @Operation(
            summary = "내 특정 몬스터 상세 정보 변경",
            description = "로그인한 사용자의 특정 몬스터 상세정보를 변경합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "변경 성공",
                            content = @Content(
                                    mediaType = "application/json",
                                    schema = @Schema(implementation = UpdateMonsterDetailResponse.class), // ← data 배열 스키마
                                    examples = @ExampleObject(value = """
                                    {
                                        "success": true,
                                        "message": "몬스터 상세 정보가 수정되었습니다.",
                                        "data": {
                                            "userMonsterId": 1,
                                            "monsterName": "금동이",
                                            "speechStyle": 4,
                                            "updatedAt": "2025-09-13T17:11:49.055482"
                                        },
                                        "timestamp": "2025-09-15T13:43:39.8850857"
                                    }
                """)
                            )
                    )
            }
    )
    @PutMapping("/{userMonsterId}")
    public ResponseEntity<ApiResponse<UpdateMonsterDetailResponse>> detailUpdate(
            @Parameter(description = "사용자의 보유 몬스터 ID", example = "1")
            @PathVariable Long userMonsterId,

            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "수정할 몬스터 상세 정보",
                    required = true,
                    content = @Content(
                            schema = @Schema(implementation = UpdateMonsterDetailRequest.class),
                            examples = @ExampleObject(value = """
                {
                  "monsterName": "금동이",
                  "speechStyle": 4
                }
                """)
                    )
            )
            @Valid @org.springframework.web.bind.annotation.RequestBody UpdateMonsterDetailRequest req,
            Principal principal
    ) {
        String username = principal.getName();
        UpdateMonsterDetailResponse data = monsterService.updateDetail(username, userMonsterId, req);

        return ResponseEntity.ok(
                ApiResponse.<UpdateMonsterDetailResponse>builder()
                        .success(true)
                        .message("몬스터 상세 정보가 수정되었습니다.")
                        .data(data)
                        .timestamp(java.time.LocalDateTime.now())
                        .build()
        );
        }


    @Operation(
            summary = "대표 몬스터 변경",
            description = "채워진 별(대표)을 누르면 해당 몬스터의 대표를 해제하고, 생성일이 가장 오래된 다른 몬스터가 대표가 됩니다. 빈 별을 누르면 해당 몬스터가 대표가 됩니다. 응답은 항상 '지금 클릭한 몬스터'의 최종 상태를 반환합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "변경 성공",
                            content = @Content(
                                    mediaType = "application/json",
                                    schema = @Schema(implementation = UpdateRepresentativeResponse.class),
                                    examples = @ExampleObject(
                                            name = "대표 변경 성공 예시",
                                            value = """
                    {
                      "success": true,
                      "message": "대표 몬스터가 변경되었습니다.",
                      "data": {
                        "userMonsterId": 2,
                        "isRepcharacter": true
                      },
                      "timestamp": "2025-09-15T16:37:36.0013007"
                    }
                    """
                                    )
                            )
                    ),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "잘못된 요청(삭제된 몬스터, 소유권 불일치 등)"),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403", description = "권한 없음")
            }
    )
    @PutMapping("/{userMonsterId}/representative")
    public ResponseEntity<ApiResponse<UpdateRepresentativeResponse>> changeRepresentative(
            @Parameter(description = "사용자의 보유 몬스터 ID", example = "2")
            @PathVariable Long userMonsterId,
            Principal principal
    ) {
        String username = principal.getName();
        UpdateRepresentativeResponse data = monsterService.changeRepresentative(username, userMonsterId);

        return ResponseEntity.ok(
                ApiResponse.<UpdateRepresentativeResponse>builder()
                        .success(true)
                        .message("대표 몬스터가 변경되었습니다.")
                        .data(data)
                        .timestamp(java.time.LocalDateTime.now())
                        .build()
        );
    }

    @Operation(
            summary = "몬스터 삭제",
            description = "지정한 몬스터를 삭제합니다. 마지막 1마리는 삭제할 수 없습니다. 대표를 삭제하면 생성일이 가장 오래된 몬스터가 자동으로 대표가 됩니다. 응답의 data에는 삭제된 몬스터를 제외한 내 몬스터 리스트가 반환됩니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "삭제 성공",
                            content = @Content(
                                    mediaType = "application/json",
                                    examples = @ExampleObject(value = """
                {
                  "success": true,
                  "message": "몬스터를 삭제했습니다.",
                  "data": [
                    {
                      "userMonsterId": 2,
                      "monsterName": "금동",
                      "type": 1,
                      "level": 0,
                      "isRepcharacter": true,
                      "createdAt": "2025-09-14T11:36:42.79732"
                    },
                    {
                      "userMonsterId": 4,
                      "monsterName": "금덩이",
                      "type": 3,
                      "level": 0,
                      "isRepcharacter": false,
                      "createdAt": "2025-09-14T11:36:42.79732"
                    }
                  ],
                  "timestamp": "2025-09-15T15:40:00"
                }
                """)
                            )
                    ),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "잘못된 요청(이미 삭제됨, 소유권 불일치 등)"),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409", description = "비즈니스 충돌(마지막 1마리 삭제 시도)")
            }
    )
    @DeleteMapping("/{userMonsterId}")
    public ResponseEntity<ApiResponse<List<GetMonsterListResponse>>> deleteMonster(
            @PathVariable Long userMonsterId,
            Principal principal
    ) {
        String username = principal.getName();
        List<GetMonsterListResponse> data = monsterService.deleteMonster(username, userMonsterId);

        return ResponseEntity.ok(
                ApiResponse.<List<GetMonsterListResponse>>builder()
                        .success(true)
                        .message("몬스터를 삭제했습니다.")
                        .data(data)
                        .timestamp(java.time.LocalDateTime.now())
                        .build()
        );
    }

}
