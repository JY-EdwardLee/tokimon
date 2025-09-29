package com.example.chatbotpet.backend.domain.community.dto.request;
// 공통 요청
import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
@Schema(description = "방 생성 요청 DTO")
public class CreateRoomRequest {

    @Schema(description = "커뮤니티 타입 (1: 토론, 2: 소개팅, 3: 뒷담)", example = "2")
    @NotNull
    private Integer communityType; // 1: 토론, 2: 소개팅, 3: 뒷담

    @Schema(description = "방 제목", example = "가을 소개팅 방")
    @NotBlank
    private String roomTitle;

    @Schema(description = "비밀번호")
    private String password;
    @Schema(description = "비밀방 여부", example = "false")
    private Boolean isPrivate = false;
    @Schema(description = "방 설명", example = "가볍고 편안한 소개팅 방")
    private String roomDetail;

    @Schema(description = "호스트(방장) 몬스터 인덱스", example = "2")
    @NotNull
    private Long hostMonstersIdx; // 방장 몬스터

    @Schema(description = "타입별 추가 정보 객체 (JSON)")
    // 타입별 추가 정보 (JSON으로 받아서 파싱)
    private Object additionalInfo;
}
