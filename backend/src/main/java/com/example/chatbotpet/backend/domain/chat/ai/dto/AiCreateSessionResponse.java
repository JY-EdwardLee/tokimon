package com.example.chatbotpet.backend.domain.chat.ai.dto;


import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AiCreateSessionResponse {
    private String session_id;
    private String type;
    private String argument;

}

