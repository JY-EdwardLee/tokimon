package com.example.chatbotpet.backend.domain.monster.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@Schema(description = "몬스터 생성 응답 DTO")
public class CreateUserMonsterResponse {

    @Schema(description = "유저 몬스터 고유 ID", example = "101")
    private Long userMonsterId;   // user_monsters.idx

    @Schema(description = "몬스터의 본명", example = "백꿍")
    private String monsterName;

    @Schema(description = "몬스터가 부르는 유저 애칭", example = "웅니")
    private String callName;

    @Schema(description = "말투 스타일", example = "1")
    private Integer speechStyle;

    @Schema(description = "생성 시각", example = "2025-09-13T17:00:00")
    private LocalDateTime createdAt;

    @Schema(description = "마지막 수정 시각", example = "2025-09-13T17:05:00")
    private LocalDateTime updatedAt;
}
