package com.example.chatbotpet.backend.domain.community.controller;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.service.RoomCreationService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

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

    public CommunityRoomController(RoomCreationService roomCreationService) {
        this.roomCreationService = roomCreationService;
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

}
