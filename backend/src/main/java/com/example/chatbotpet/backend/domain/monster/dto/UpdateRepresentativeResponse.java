package com.example.chatbotpet.backend.domain.monster.dto;

import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "대표 몬스터 지정/해제 응답 DTO")
public class UpdateRepresentativeResponse {

    @Schema(description = "유저의 보유 몬스터 ID", example = "1")
    private Long userMonsterId;

    @Schema(description = "대표 캐릭터 여부", example = "true")
    private Boolean isRepcharacter;

}
