package com.example.chatbotpet.backend.domain.game.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ArgumentRequest {

    @NotNull
    @JsonProperty("session_id")
    private Long sessionId;

    @JsonProperty("argument")
    private String argument;

}
