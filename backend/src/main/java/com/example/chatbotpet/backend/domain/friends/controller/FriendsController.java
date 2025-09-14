package com.example.chatbotpet.backend.domain.friends.controller;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestListDto;
import com.example.chatbotpet.backend.domain.friends.service.FriendsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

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

    @GetMapping("/requests/sent")
    @Operation(summary = "보낸 친구 요청 목록 조회",
            description = "현재 사용자가 다른 사용자들에게 보낸 친구 요청 목록을 조회합니다. (수락/거절/대기중 모두 포함)")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "보낸 친구 요청 목록 조회 성공"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<FriendRequestListDto>> getSentFriendRequests(
            @RequestHeader("userId") Long currentUserId) {// 임시로 헤더에서 받기

        List<FriendRequestListDto> sentRequests = friendsService.getSentFriendRequests(currentUserId);
        return ResponseEntity.ok(sentRequests);
    }

    @GetMapping("/requests/received")
    @Operation(summary = "받은 친구 요청 목록 조회",
            description = "현재 사용자가 다른 사용자들로부터 받은 친구 요청 목록을 조회합니다. (수락/거절/대기중 모두 포함)")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "받은 친구 요청 목록 조회 성공"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<FriendRequestListDto>> getReceivedFriendRequests(
            @RequestHeader("userId") Long currentUserId) {// 임시로 헤더에서 받기

        List<FriendRequestListDto> receivedRequests = friendsService.getReceivedFriendRequests(currentUserId);
        return ResponseEntity.ok(receivedRequests);
    }

}
