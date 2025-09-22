package com.example.chatbotpet.backend.domain.game.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SessionCreateRequest {

    @NotNull
    private Long userId;
    @NotNull
    private Long monsterId;
    @NotNull
    private String monsterName;
    @NotNull
    private String userNickname;

    private String monsterTraits; //null가능

    private String type; //"debate" / "blind_date"
    private String argument; //토론 입장
    private String topic; // 토론 주제

}
