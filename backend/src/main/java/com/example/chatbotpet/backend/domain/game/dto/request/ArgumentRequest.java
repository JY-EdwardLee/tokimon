package com.example.chatbotpet.backend.domain.game.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ArgumentRequest {

    @NotNull
    private Long sessionId;
    private String Argument;

}
