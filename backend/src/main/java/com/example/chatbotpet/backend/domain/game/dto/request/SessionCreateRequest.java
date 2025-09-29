package com.example.chatbotpet.backend.domain.game.dto.request;

import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SessionCreateRequest {

    @NotNull
    @JsonProperty("user_id")
    private Long userId;
    @NotNull
    @JsonProperty("monster_id")
    private Long monsterId;
    @NotNull
    @JsonProperty("monster_name")
    private String monsterName;
    @NotNull
    @JsonProperty("user_nickname")
    private String userNickname;

    @JsonProperty("monster_traits")
    private String monsterTraits; //null가능

    @JsonProperty("type")
    private String type; //"debate" / "blind_date"
    @JsonProperty("argument")
    private String argument; //토론 입장
    @JsonProperty("topic")
    private String topic; // 토론 주제

    @JsonProperty("character_profile")
    private CharacterProfile characterProfile;

    // 토론용 생성자
    public SessionCreateRequest(Long userId, Long monsterId, String monsterName,
                                String userNickname, String monsterTraits,
                                String type, String argument, String topic) {
        this.userId = userId;
        this.monsterId = monsterId;
        this.monsterName = monsterName;
        this.userNickname = userNickname;
        this.monsterTraits = monsterTraits; // null로 전달
        this.type = type;
        this.argument = argument;
        this.topic = topic;
        this.characterProfile = null;
    }

    // 소개팅용 생성자
    public SessionCreateRequest(Long userId, Long monsterId, String monsterName,
                                String userNickname, CharacterProfile characterProfile, String type) {
        this.userId = userId;
        this.monsterId = monsterId;
        this.monsterName = monsterName;
        this.userNickname = userNickname;
        this.characterProfile = characterProfile;
        this.type = type;
        this.monsterTraits = null;
        this.argument = null;
        this.topic = null;
    }

}
