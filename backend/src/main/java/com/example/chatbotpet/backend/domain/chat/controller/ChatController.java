// PersonalChatController.java
package com.example.chatbotpet.backend.domain.chat.controller;

import com.example.chatbotpet.backend.global.security.JwtTokenProvider;

import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionRequest;
import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionResponse;
import com.example.chatbotpet.backend.domain.chat.service.ChatService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/chat/")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService service;
    private final JwtTokenProvider jwtTokenProvider;

    @PostMapping("/self/session")
    public ResponseEntity<ApiResponse<CreateSessionResponse>> createOrGetSession(
            @Valid @RequestBody CreateSessionRequest req,
            @RequestHeader("Authorization") String authHeader
    ) {
        String token = authHeader.replace("Bearer ", "");
        Long authedUserId = jwtTokenProvider.getUserId(token);

        CreateSessionResponse data = service.createOrGetTodaySession(req, authedUserId);
        return ResponseEntity.ok(ApiResponse.success(data, "챗봇 채팅방이 준비되었습니다."));
    }

}
