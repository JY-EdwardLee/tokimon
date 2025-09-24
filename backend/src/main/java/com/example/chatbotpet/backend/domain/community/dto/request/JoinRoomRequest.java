package com.example.chatbotpet.backend.domain.community.dto.request;
// 방 참가 요청
import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
@Schema(description = "방 참가 요청 DTO")
public class JoinRoomRequest {

//    @NotNull
//    private Long roomIdx;
    @Schema(description = "참가 몬스터 인덱스", example = "5")
    @NotNull
    private Long participantMonstersIdx; // 출전 몬스터

    @Schema(description = "소개팅방 프로필(소개팅방만 사용)", nullable = true)
    // 소개팅방만 사용
    private CharacterProfileRequest characterProfile;

    @Schema(description = "비밀방 비밀번호(비밀방일 때 필수)", example = "1234", nullable = true)
    private String password;

}
