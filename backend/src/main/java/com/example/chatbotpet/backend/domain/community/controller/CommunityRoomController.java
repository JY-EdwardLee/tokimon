package com.example.chatbotpet.backend.domain.community.controller;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.JoinRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.service.CommunityRoomQueryService;
import com.example.chatbotpet.backend.domain.community.service.RoomCreationService;
import com.example.chatbotpet.backend.domain.community.service.RoomParticipationService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.Parameter;
import java.util.List;
import java.util.Map;


/**
 * 커뮤니티 게임방 생성/관리 컨트롤러
 * 역할 :Http 요청 수신, 기본 검증, 응답 포맷팅
 * */

@RestController
@RequestMapping("/api/community")
@CrossOrigin(origins = "*")
@Tag(name = "Community Room API", description = "커뮤니티 게임방 생성/관리 API")
@Slf4j
public class CommunityRoomController {

    private final RoomCreationService roomCreationService;
    private final CommunityRoomQueryService communityRoomQueryService;
    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RoomParticipationService roomParticipationService;
    private final CommunityRoomRepository communityRoomRepository;
    private  final RedisCharacterProfileService redisCharacterProfileService;

    public CommunityRoomController(RoomCreationService roomCreationService,
                                   CommunityRoomQueryService communityRoomQueryService,
                                   RedisGameSessionService redisGameSessionService,
                                   RedisRoomStatusService redisRoomStatusService,
                                   RoomParticipationService roomParticipationService,
                                   CommunityRoomRepository communityRoomRepository,
                                   RedisCharacterProfileService redisCharacterProfileService) {

        this.roomCreationService = roomCreationService;
        this.communityRoomQueryService = communityRoomQueryService;
        this.redisGameSessionService = redisGameSessionService;
        this.redisRoomStatusService = redisRoomStatusService;
        this.roomParticipationService = roomParticipationService;
        this.communityRoomRepository = communityRoomRepository;
        this.redisCharacterProfileService = redisCharacterProfileService;
    }

    /**
     * 게임방 생성 API
     * POST /api/community/rooms
     */
    @Operation(summary = "게임방 생성", description = "새로운 게임방을 생성합니다.")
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
    @Operation(summary = "방 목록 조회", description = "방 목록을 조회합니다.")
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

    /**
     * 방 참가 API
     * POST /api/community/rooms/{roomId}/join
     */
    @Operation(summary = "방 참가", description = "방에 참가합니다.")
    @PostMapping("/rooms/{roomId}/join")
    public ResponseEntity<ApiResponse<JoinRoomResponse>> joinRoom(
            @PathVariable Long roomId,
            @RequestBody @Valid JoinRoomRequest request) {

        try {
            log.info("방 참가 API 호출 - 방 ID: {}, 몬스터 ID: {}",
                    roomId, request.getParticipantMonstersIdx());

            JoinRoomResponse response = roomParticipationService.joinRoom(roomId, request);
            return ResponseEntity.ok(ApiResponse.success(response));

        } catch (IllegalArgumentException e) {
            log.warn("방 참가 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("방 참가 실패 - 방 ID: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("방 참가 처리 중 오류가 발생했습니다."));
        }
    }

    /**
     * 방 나가기 API - 참가자만 가능
     * DELETE /api/community/rooms/{roomId}/leave
     */
    @Operation(summary = "방 나가기", description = "방에서 나갑니다.")
    @DeleteMapping("/rooms/{roomId}/leave")
    public ResponseEntity<ApiResponse<String>> leaveRoom(@PathVariable Long roomId) {

        try {
            log.info("방 나가기 API 호출 - 방 ID: {}", roomId);

            roomParticipationService.leaveRoom(roomId);
            return ResponseEntity.ok(ApiResponse.success("방에서 나가기가 완료되었습니다."));

        } catch (IllegalArgumentException e) {
            log.warn("방 나가기 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("방 나가기 실패 - 방 ID: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("방 나가기 처리 중 오류가 발생했습니다."));
        }
    }

    @Operation(summary = "준비 상태 변경", description = "준비 상태를 토글합니다.")
    @PostMapping("/rooms/{roomId}/ready")
    public ResponseEntity<ApiResponse<Map<String, Object>>> toggleReady(@PathVariable Long roomId) {

        try {
            log.info("준비 상태 토글 API 호출 - 방 ID: {}", roomId);

            Map<String, Object> result = roomParticipationService.toggleReady(roomId);
            return ResponseEntity.ok(ApiResponse.success(result));

        } catch (IllegalArgumentException e) {
            log.warn("준비 상태 토글 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("준비 상태 토글 실패 - 방 ID: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("준비 상태 변경 중 오류가 발생했습니다."));
        }
    }

    @Operation(summary = "게임 시작", description = "방장이 게임을 시작합니다.")
    @PostMapping("/rooms/{roomId}/start")
    public ResponseEntity<ApiResponse<Map<String, Object>>> startGame(@PathVariable Long roomId) {

        try {
            log.info("게임 시작 API 호출 - 방 ID: {}", roomId);

            Map<String, Object> result = roomParticipationService.startGame(roomId);
            return ResponseEntity.ok(ApiResponse.success(result));

        } catch (IllegalArgumentException e) {
            log.warn("게임 시작 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("게임 시작 실패 - 방 ID: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("게임 시작 처리 중 오류가 발생했습니다."));
        }
    }
    @Operation(summary = "방 삭제", description = "방장이 방을 삭제합니다.")
    // 방삭제 (방장만가능)
    @DeleteMapping("/rooms/{roomId}")
    public ResponseEntity<ApiResponse<String>> deleteRoom(@PathVariable Long roomId) {

        try {
            log.info("방 삭제 API 호출 - 방 ID: {}", roomId);

            Long currentUserId = getCurrentUserId(); // TODO: 실제 인증 로직

            // 방장 권한 확인
            CommunityRoom room = communityRoomRepository.findById(roomId)
                    .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

            if (!room.getUsersIdx().equals(currentUserId)) {
                throw new IllegalArgumentException("방장만 방을 삭제할 수 있습니다.");
            }

            // 방 비활성화 (논리적 삭제)
            room.setIsActive(false);
            communityRoomRepository.save(room);

            // Redis 데이터 정리
            redisGameSessionService.clearSessionData(roomId);
            redisRoomStatusService.clearRoomStatusData(roomId);

            // 소개팅방인 경우 캐릭터 프로필도 정리
            if (room.getCommunityType() == 2) {
                String hostKey = RedisCharacterProfileService.generateHostCharacterKey(roomId);
                redisCharacterProfileService.deleteCharacterProfile(hostKey);
            }

            return ResponseEntity.ok(ApiResponse.success("방이 삭제되었습니다."));

        } catch (IllegalArgumentException e) {
            log.warn("방 삭제 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("방 삭제 실패 - 방 ID: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("방 삭제 처리 중 오류가 발생했습니다."));
        }
    }

    private Long getCurrentUserId() {
        return 1L; // TODO: 실제 인증된 사용자 ID 조회 로직 구현
    }

}
