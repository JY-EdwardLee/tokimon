package com.example.chatbotpet.backend.domain.friends.controller;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.service.FriendsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/friends")
@RequiredArgsConstructor
@Tag(name = "Friends" , description = "친구 관리 API")
public class FriendsController {

    private final FriendsService friendsService;

    @PostMapping("/requests")
    @Operation(summary = "친구 요청 보내기", description = "다른 사용자에게 친구 요청을 보냅니다.")
    public ResponseEntity<String> sendFriendRequest(
            // TODO: JWT 토큰에서 사용자 ID 추출하는 부분은 나중에 구현
            @RequestHeader("userId") Long currentUserId, // 임시로 헤더에서 받기
            @Valid @RequestBody FriendRequestDto requestDto) {

        friendsService.sendFriendRequest(currentUserId, requestDto);
        return ResponseEntity.ok("친구 요청이 성공적으로 전송되었습니다.");
    }

}
