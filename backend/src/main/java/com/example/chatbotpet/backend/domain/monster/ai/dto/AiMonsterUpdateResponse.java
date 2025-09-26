package com.example.chatbotpet.backend.domain.monster.ai.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

@Builder
public class AiMonsterUpdateResponse {

    @JsonProperty("speech_style")
    private Long speechStyle;

}
