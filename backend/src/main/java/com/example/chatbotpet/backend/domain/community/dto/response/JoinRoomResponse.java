package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JoinRoomResponse {

    private Boolean success;        // 참가 성공 여부
    private String message;         // 성공/실패 메시지
    private Long roomIdx;          // 참가한 방 ID
    private Long participantId;    // 참가자 ID (선택사항)

}
