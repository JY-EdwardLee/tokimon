package com.example.chatbotpet.backend.domain.monster.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class GetMonsterListResponse {

    @Schema(description = "유저 몬스터 고유 ID", example = "101")
    private Long userMonsterId;

    @Schema(description = "몬스터 이름", example = "백꿍")
    private String monsterName;

    @Schema(description = "몬스터 타입", example = "0")
    private Integer type;

    @Schema(description = "현재 레벨", example = "1")
    private Integer level;

    @Schema(description = "대표 캐릭터 여부", example = "true")
    private Boolean isRepcharacter;

    @Schema(description = "생성일시", example = "2025-09-14T11:45:00")
    private LocalDateTime createdAt;
}
