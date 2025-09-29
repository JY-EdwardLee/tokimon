package com.example.chatbotpet.backend.domain.friends.dto.request;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
// 친구 수락/거절용

@Getter
@NoArgsConstructor
@Schema(description = "친구 요청 응답 dto (수락/거절)")
public class FriendRequestResponseDto {

    @NotNull(message = "응답 여부는 필수")
    @Schema(description = "친구 요청 응답 (true: 수락, false: 거절)",
            example = "true",
            allowableValues = {"true", "false"})
    private Boolean accept;

    public FriendRequestResponseDto(Boolean accept){
        this.accept = accept;
    }
}
