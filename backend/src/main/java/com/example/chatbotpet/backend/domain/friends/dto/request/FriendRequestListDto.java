package com.example.chatbotpet.backend.domain.friends.dto.request;
import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FriendRequestListDto {

    private Long requestId;         // 친구 요청 ID
    private Long userId;            // 상대방 사용자 ID
    private String nickname;        // 상대방 닉네임
    private String imageUrl;        // 상대방 프로필 이미지
    private Integer gender;         // 상대방 성별
    private Integer acceptance;     // 요청 상태 (0:대기중, 1:수락됨, 2:거절됨)
    private LocalDateTime requestedAt; // 요청 시간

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
