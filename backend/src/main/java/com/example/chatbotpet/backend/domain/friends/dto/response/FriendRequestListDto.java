package com.example.chatbotpet.backend.domain.friends.dto.response;
import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "친구 요청 목록 응답 DTO")
public class FriendRequestListDto {

    @Schema(description = "친구 요청 ID", example = "1")
    private Long requestId;

    @Schema(description = "상대방 사용자 ID", example = "2")
    private Long userId;

    @Schema(description = "상대방 닉네임", example = "이영희")
    private String nickname;

    @Schema(description = "상대방 프로필 이미지 URL", example = "https://example.com/profile2.jpg")
    private String imageUrl;

    @Schema(description = "상대방 성별 (0: 남성, 1: 여성)", example = "1", allowableValues = {"0", "1"})
    private Integer gender;

    @Schema(description = "요청 상태 (0: 대기중, 1: 수락됨, 2: 거절됨)", example = "0", allowableValues = {"0", "1", "2"})
    private Integer acceptance;

    @Schema(description = "요청 시간", example = "2025-09-15T03:45:00")
    private LocalDateTime requestedAt;
    /**
     * 보낸 친구 요청 목록용 - 받는 사람(toUser) 정보를 보여줌
     */
    public static FriendRequestListDto fromSentRequest(FriendRequest request) {
        return FriendRequestListDto.builder()
                .requestId(request.getId())
                .userId(request.getToUser().getId())        // 받는 사람 ID
                .nickname(request.getToUser().getNickname()) // 받는 사람 닉네임
                .imageUrl(request.getToUser().getImageUrl()) // 받는 사람 이미지
                .gender(request.getToUser().getGender())     // 받는 사람 성별
                .acceptance(request.getAcceptance())         // 요청 상태
                .requestedAt(request.getCreatedAt())         // 요청 시간
                .build();
    }

    /**
     * 받은 친구 요청 목록용 - 보내는 사람(fromUser) 정보를 보여줌
     */
    public static FriendRequestListDto fromReceivedRequest(FriendRequest request) {
        return FriendRequestListDto.builder()
                .requestId(request.getId())
                .userId(request.getFromUser().getId())        // 보내는 사람 ID
                .nickname(request.getFromUser().getNickname()) // 보내는 사람 닉네임
                .imageUrl(request.getFromUser().getImageUrl()) // 보내는 사람 이미지
                .gender(request.getFromUser().getGender())     // 보내는 사람 성별
                .acceptance(request.getAcceptance())           // 요청 상태
                .requestedAt(request.getCreatedAt())           // 요청 시간
                .build();
    }
}
