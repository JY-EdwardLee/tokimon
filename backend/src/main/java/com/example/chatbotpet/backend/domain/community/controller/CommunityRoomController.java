package com.example.chatbotpet.backend.domain.community.controller;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.service.CommunityRoomQueryService;
import com.example.chatbotpet.backend.domain.community.service.RoomCreationService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 커뮤니티 게임방 생성/관리 컨트롤러
 * 역할 :Http 요청 수신, 기본 검증, 응답 포맷팅
 * */

@RestController
@RequestMapping("/api/community")
@CrossOrigin(origins = "*")
@Slf4j
public class CommunityRoomController {

    private final RoomCreationService roomCreationService;
    private final CommunityRoomQueryService communityRoomQueryService;

    public CommunityRoomController(RoomCreationService roomCreationService,
                                   CommunityRoomQueryService communityRoomQueryService) {
        this.roomCreationService = roomCreationService;
        this.communityRoomQueryService = communityRoomQueryService;
    }

    /**
     * 게임방 생성 API
     * POST /api/community/rooms
     */
    @PostMapping("/rooms")
    public ResponseEntity<ApiResponse<CreateRoomResponse>> createRoom(
            @RequestBody @Valid CreateRoomRequest request) {

        try {
            log.info("방 생성 API 호출 - 타입: {}", request.getCommunityType());

            // 서비스에 방 생성 위임
            CreateRoomResponse response = roomCreationService.createRoom(request);

            // 성공 응답 반환
            return ResponseEntity.ok(ApiResponse.success(response));

        } catch (IllegalArgumentException e) {
            log.warn("방 생성 실패 - 잘못된 요청: {}", e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error("잘못된 요청: " + e.getMessage()));

        } catch (Exception e) {
            log.error("방 생성 실패 - 서버 오류", e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("서버 오류가 발생했습니다."));
        }
    }

    /**
     * 방 목록 조회 (Redis 상태 + DB 다중 필터링)
     * GET /api/community/rooms
     *
     * @param communityType 커뮤니티 타입 (1: 토론, 2: 소개팅, 3: 뒷담) - 선택사항
     * @param includePrivate 비밀방 포함 여부 (기본값: false) - 선택사항
     * @param gameStatus 게임 상태 ("WAITING", "IN_PROGRESS", "FINISHED") - 선택사항
     * @return 방 목록 응답
     */
    @GetMapping("/rooms")
    public ResponseEntity<ApiResponse<List<RoomListResponse>>> getRooms(
            @RequestParam(required = false) Integer communityType,
            @RequestParam(required = false, defaultValue = "false") Boolean includePrivate,
            @RequestParam(required = false) String gameStatus) {

        try {
            log.info("방 목록 조회 API 호출 - 타입: {}, 비밀방포함: {}, 상태: {}",
                    communityType, includePrivate, gameStatus);

            List<RoomListResponse> rooms = communityRoomQueryService.getRooms(
                    communityType, includePrivate, gameStatus);

            return ResponseEntity.ok(ApiResponse.success(rooms));

        } catch (Exception e) {
            log.error("방 목록 조회 실패", e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("방 목록 조회 중 오류가 발생했습니다: " + e.getMessage()));
        }
    }


}
