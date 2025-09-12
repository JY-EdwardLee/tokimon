package com.example.chatbotpet.backend.domain.community.dto.request;
// 방 참가 요청

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class JoinRoomRequest {

//    @NotNull
//    private Long roomIdx;

    @NotNull
    private Long participantMonstersIdx; // 출전 몬스터

    // 소개팅방만 사용
    private CharacterProfileRequest characterProfile;

}
