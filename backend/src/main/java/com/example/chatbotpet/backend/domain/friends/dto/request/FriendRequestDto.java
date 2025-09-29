package com.example.chatbotpet.backend.domain.friends.dto.request;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "친구 요청 전송 DTO")
public class FriendRequestDto {

    @NotNull(message = "친구 요청을 보낼 사용자 ID는 필수입니다.")
    @Schema(description = "친구 요청을 받을 사용자의 ID", example = "2")
    private Long toUserIdx;

    // 생성자
    public FriendRequestDto(Long toUserIdx) {
        this.toUserIdx = toUserIdx;
    }
}
