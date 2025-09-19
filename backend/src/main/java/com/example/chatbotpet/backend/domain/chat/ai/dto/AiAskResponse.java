package com.example.chatbotpet.backend.domain.chat.ai.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

// AiAskResponse.java
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiAskResponse {
    @JsonProperty("message_id")
    private Long messageId;

    @JsonAlias({"response","text","answer","message"})
    private String response;
}

