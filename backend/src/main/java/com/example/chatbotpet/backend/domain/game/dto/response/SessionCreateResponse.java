package com.example.chatbotpet.backend.domain.game.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class SessionCreateResponse {

    @JsonProperty("session_id")
    private Long sessionId;
}
