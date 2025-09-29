package com.example.chatbotpet.backend.domain.friends.controller;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestResponseDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendRequestListDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.UserSearchDto;
import com.example.chatbotpet.backend.domain.friends.service.FriendsService;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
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
    private final JwtTokenProvider jwtTokenProvider;
    @PostMapping("/requests")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "친구 요청 전송 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 (자기 자신에게 요청, 이미 친구, 중복 요청 등)"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    @Operation(summary = "친구 요청 보내기", description = "다른 사용자에게 친구 요청을 보냅니다.")
    public ResponseEntity<String> sendFriendRequest(
            // TODO: JWT 토큰에서 사용자 ID 추출하는 부분은 나중에 구현
            @RequestHeader("Authorization") String authHeader,// 임시로 헤더에서 받기
            @Valid @RequestBody FriendRequestDto requestDto) {

        String token = authHeader.replace("Bearer ", "");

        // 토큰에서 userId 추출
        Long currentUserId = jwtTokenProvider.getUserId(token);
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

    @PostMapping("/requests/{requestId}")
    @Operation(summary = "친구 요청 수락/거절",
            description = "받은 친구 요청을 수락하거나 거절합니다. 수락하면 친구 관계가 생성됩니다.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "친구 요청 처리 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 (권한 없음, 이미 처리된 요청 등)"), // 확인 필요
            @ApiResponse(responseCode = "404", description = "친구 요청을 찾을 수 없음")

    })
    public ResponseEntity<String> respondToFriendRequest(
            @RequestHeader("userId") Long currentUserId,
            @PathVariable Long requestId,
            @Valid @RequestBody FriendRequestResponseDto responseDto) {

        friendsService.respondToFriendRequest(requestId, currentUserId, responseDto);

        String message = responseDto.getAccept() ?
                "친구 요청을 수락했습니다. 이제 친구가 되었습니다!" :
                "친구 요청을 거절했습니다.";

        return ResponseEntity.ok(message);
    }

    @DeleteMapping("/requests/{requestId}")
    @Operation(summary = "친구 요청 취소",
            description = "내가 보낸 친구 요청을 취소합니다. 대기중인 요청만 취소할 수 있습니다.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "친구 요청 취소 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 (권한 없음, 이미 처리된 요청 등)"),
            @ApiResponse(responseCode = "404", description = "친구 요청을 찾을 수 없음")
    })
    public ResponseEntity<String> cancelFriendRequest(
            @RequestHeader("userId") Long currentUserId,
            @PathVariable Long requestId) {

        friendsService.cancelFriendRequest(requestId, currentUserId);
        return ResponseEntity.ok("친구 요청을 취소했습니다.");
    }

    @GetMapping("/my")
    @Operation(summary = "내 친구 목록 조회",
            description = "현재 사용자의 친구 목록을 조회합니다. 친구가 된 날짜 순으로 최신부터 정렬됩니다.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "친구 목록 조회 성공"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<FriendDto>> getMyFriends(
            @RequestHeader("userId") Long currentUserId) {

        List<FriendDto> friends = friendsService.getMyFriends(currentUserId);
        return ResponseEntity.ok(friends);
    }

    @GetMapping("/search")
    @Operation(summary = "사용자 검색",
            description = "닉네임으로 사용자를 검색합니다. 검색 키워드가 포함된 닉네임을 가진 사용자를 최대 20명까지 반환합니다.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "사용자 검색 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 검색 키워드")
    })
    public ResponseEntity<List<UserSearchDto>> searchUsers(
            @RequestHeader("userId") Long currentUserId,
            @Parameter(description = "검색할 닉네임 키워드", example = "맘")
            @RequestParam String keyword) {

        List<UserSearchDto> searchResults = friendsService.searchUsers(keyword, currentUserId);
        return ResponseEntity.ok(searchResults);
    }

    @DeleteMapping("/{friendId}")
    @Operation(summary = "친구 삭제",
            description = "친구 목록에서 친구를 삭제합니다.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "친구 삭제 성공"),
            @ApiResponse(responseCode = "404", description = "친구 관계를 찾을 수 없음")
    })
    public ResponseEntity<String> deleteFriend(
            @RequestHeader("Authorization") String authHeader,
            @Parameter(description = "삭제할 친구의 사용자 ID")
            @PathVariable Long friendId) {

        String token = authHeader.replace("Bearer ", "");
        Long currentUserId = jwtTokenProvider.getUserId(token);

        friendsService.deleteFriend(currentUserId, friendId);
        return ResponseEntity.ok("성공적으로 친구를 삭제했습니다.");
    }
}
