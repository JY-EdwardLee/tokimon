package com.example.chatbotpet.backend.domain.friends.dto.response;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@NoArgsConstructor
@Builder
@Schema(description = "사용자 검색 결과 DTO")
public class UserSearchDto {

    @Schema(description = "사용자 ID", example = "3")
    private Long userId;

    @Schema(description = "닉네임", example = "김맘")
    private String nickname;

    @Setter
    @Schema(description = "프로필 이미지 URL", example = "https://example.com/profile3.jpg")
    private String imageUrl;

    @Schema(description = "성별 (0: 남성, 1: 여성)", example = "1", allowableValues = {"0", "1"})
    private Integer gender;

    @Schema(description = "이미 친구인지 여부", example = "false")
    private Boolean isFriend;

    @Schema(description = "친구 요청이 진행중인지 여부 (보낸/받은 요청 포함)", example = "false")
    private Boolean hasRequestPending;

    /**
     * Users 엔티티에서 UserSearchDto 생성
     */
    public static UserSearchDto from(Users user, Boolean isFriend, Boolean hasRequestPending) {
        return UserSearchDto.builder()
                .userId(user.getId())
                .nickname(user.getNickname())
                .imageUrl(user.getImageUrl())
                .gender(user.getGender())
                .isFriend(isFriend)
                .hasRequestPending(hasRequestPending)
                .build();
    }

    // 생성자 (Builder가 생성)
    public UserSearchDto(Long userId, String nickname, String imageUrl, Integer gender,
                         Boolean isFriend, Boolean hasRequestPending) {
        this.userId = userId;
        this.nickname = nickname;
        this.imageUrl = imageUrl;
        this.gender = gender;
        this.isFriend = isFriend;
        this.hasRequestPending = hasRequestPending;
    }
}
