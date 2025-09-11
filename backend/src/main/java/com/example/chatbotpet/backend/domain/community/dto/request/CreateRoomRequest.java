package com.example.chatbotpet.backend.domain.community.dto.request;
// 공통 요청

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CreateRoomRequest {

    @NotNull
    private Integer communityType; // 1: 토론, 2: 소개팅, 3: 뒷담

    @NotBlank
    private String roomTitle;

    private String password;
    private Boolean isPrivate = false;
    private String roomDetail;

    @NotNull
    private Long hostMonstersIdx; // 방장 몬스터

    // 타입별 추가 정보 (JSON으로 받아서 파싱)
    private Object additionalInfo;
}
