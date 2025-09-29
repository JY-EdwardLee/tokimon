package com.example.chatbotpet.backend.domain.community.controller;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.JoinRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.ParticipantUpdateRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.RoomDetailResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.service.*;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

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
@RequiredArgsConstructor
public class CommunityRoomController {

    private final RoomCreationService roomCreationService;
    private final CommunityRoomQueryService communityRoomQueryService;
//    private final RedisGameSessionService redisGameSessionService;
//    private final RedisRoomStatusService redisRoomStatusService;
    private final RoomParticipationService roomParticipationService;
    private final CommunityRoomRepository communityRoomRepository;
    private  final RedisCharacterProfileService redisCharacterProfileService;
//    private final CommunityRoomUpdateService roomUpdateService;
//    private final ParticipantUpdateService participantUpdateService;
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * 게임방 생성 API
     * POST /api/community/rooms
     */
    @Operation(
            summary = "게임방 생성",
            description = "새로운 게임방을 생성합니다. 커뮤니티 타입별로 추가 정보가 필요합니다.",
            responses ={
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "방 생성 성공",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "토론방 생성 성공 (직접선택)",
                                                    value = """
                                                            {
                                                                "success": true,
                                                                "message": null,
                                                                "data": {
                                                                    "roomIdx": 33,
                                                                    "roomType": "DEBATE",
                                                                    "message": "토론방이 성공적으로 생성되었습니다.",
                                                                    "roomTitle": "물복 vs 딱복 토론방",
                                                                    "debateRoomIdx": 11,
                                                                    "meetingRoomIdx": null,
                                                                    "topicTitle": "4족 보행 동물 바지 논쟁",
                                                                    "positionA": "다리 네개에 모두 입힌다",
                                                                    "positionB": "하반신에만 입힌다",
                                                                    "hostPosition": "A",
                                                                    "meetingTheme": null
                                                                },
                                                                "timestamp": "2025-09-16T10:43:46.9964451"
                                                            }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "토론방 생성 성공 (랜덤)",
                                                    value = """
                                                            {
                                                                "success": true,
                                                                "message": null,
                                                                "data": {
                                                                    "roomIdx": 34,
                                                                    "roomType": "DEBATE",
                                                                    "message": "토론방이 성공적으로 생성되었습니다.",
                                                                    "roomTitle": "랜덤 토론방",
                                                                    "debateRoomIdx": 12,
                                                                    "meetingRoomIdx": null,
                                                                    "topicTitle": "긴급상황 우선순위",
                                                                    "positionA": "목욕탕 화재시 얼굴 가리기",
                                                                    "positionB": "목욕탕 화재시 중요부위 가리기",
                                                                    "hostPosition": "B",
                                                                    "meetingTheme": null
                                                                },
                                                                "timestamp": "2025-09-16T10:45:07.9536193"
                                                            }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "소개팅방 생성 성공",
                                                    value = """
                                                            {
                                                                "success": true,
                                                                "message": null,
                                                                "data": {
                                                                    "roomIdx": 31,
                                                                    "roomType": "DATE",
                                                                    "message": "소개팅방이 성공적으로 생성되었습니다.",
                                                                    "roomTitle": "20대살 소개팅방",
                                                                    "debateRoomIdx": null,
                                                                    "meetingRoomIdx": 16,
                                                                    "topicTitle": null,
                                                                    "positionA": null,
                                                                    "positionB": null,
                                                                    "hostPosition": null,
                                                                    "meetingTheme": "cafe"
                                                                },
                                                                "timestamp": "2025-09-16T10:40:06.5785549"
                                                            }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "뒷담방 생성 성공",
                                                    value = """
                                                            {
                                                                "success": true,
                                                                "message": null,
                                                                "data": {
                                                                    "roomIdx": 35,
                                                                    "roomType": "GOSSIP",
                                                                    "message": "뒷담방이 성공적으로 생성되었습니다.",
                                                                    "roomTitle": "재미있는 뒷담방",
                                                                    "debateRoomIdx": null,
                                                                    "meetingRoomIdx": null,
                                                                    "topicTitle": null,
                                                                    "positionA": null,
                                                                    "positionB": null,
                                                                    "hostPosition": null,
                                                                    "meetingTheme": null
                                                                },
                                                                "timestamp": "2025-09-16T10:46:09.2235794"
                                                            }
                    """
                                            )
                                    }
                            )),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "400",
                            description = "잘못된 요청",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "필수 정보 누락",
                                                    value = """
                    {
                        "success": false,
                        "message": "토론 주제는 필수입니다",
                        "data": null,
                        "timestamp": "2025-09-15T17:20:00"
                    }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "잘못된 커뮤니티 타입",
                                                    value = """
                    {
                        "success": false,
                        "message": "올바르지 않은 커뮤니티 타입입니다",
                        "data": null,
                        "timestamp": "2025-09-15T17:20:00"
                    }
                    """
                                            )
                                    }
                            )),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "500",
                            description = "서버 오류",
                            content = @Content(mediaType = "application/json",
                                    examples = @ExampleObject(
                                            value = """
                {
                    "success": false,
                    "message": "서버 오류가 발생했습니다",
                    "data": null,
                    "timestamp": "2025-09-15T17:20:00"
                }
                """
                                    )
                            ))
            }
    )
    @PostMapping("/rooms")
    public ResponseEntity<ApiResponse<CreateRoomResponse>> createRoom(
            @RequestBody @Valid CreateRoomRequest request,
            @RequestHeader("Authorization") String authHeader) {

        try {
            log.info("방 생성 API 호출 - 타입: {}", request.getCommunityType());

            // 토큰에서 userId 추출
            String token = authHeader.replace("Bearer ","");
            Long currentUserId = jwtTokenProvider.getUserId(token);

            // 서비스에 방 생성 위임
            CreateRoomResponse response = roomCreationService.createRoom(currentUserId, request);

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
    @Operation(
            summary = "방 목록 조회",
            description = "방 목록을 조회합니다. 필터링 옵션을 통해 원하는 조건의 방만 조회할 수 있습니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "방 목록 조회 성공",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "소개팅방 목록",
                                                    value = """
                    {
                        "success": true,
                        "message": null,
                        "data": [
                            {
                                "roomIdx": 12,
                                "roomTitle": "나 안아",
                                "roomDetail": "반말모드",
                                "communityType": 2,
                                "roomTypeDisplay": "DATE",
                                "isPrivate": false,
                                "hasPassword": false,
                                "createdAt": "2025-09-11T20:57:41",
                                "hostUserId": 1,
                                "hostMonsterId": 2,
                                "gameStatus": "WAITING",
                                "currentPlayers": 1,
                                "maxPlayers": 2
                            }
                        ],
                        "timestamp": "2025-09-11T21:23:47"
                    }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "토론방 목록",
                                                    value = """
                    {
                        "success": true,
                        "message": null,
                        "data": [
                            {
                                "roomIdx": 5,
                                "roomTitle": "물복 vs 딱복 토론방",
                                "roomDetail": "뜨거운 토론 랫츠고",
                                "communityType": 1,
                                "roomTypeDisplay": "DEBATE",
                                "isPrivate": false,
                                "hasPassword": false,
                                "createdAt": "2025-09-11T18:30:15",
                                "hostUserId": 2,
                                "hostMonsterId": 1,
                                "gameStatus": "WAITING",
                                "currentPlayers": 1,
                                "maxPlayers": 2
                            }
                        ],
                        "timestamp": "2025-09-15T17:25:00"
                    }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "뒷담방 목록",
                                                    value = """
                    {
                        "success": true,
                        "message": null,
                        "data": [
                            {
                                "roomIdx": 8,
                                "roomTitle": "재미있는 뒷담방",
                                "roomDetail": "편하게 이야기해요",
                                "communityType": 3,
                                "roomTypeDisplay": "GOSSIP",
                                "isPrivate": false,
                                "hasPassword": false,
                                "createdAt": "2025-09-11T19:45:22",
                                "hostUserId": 3,
                                "hostMonsterId": 4,
                                "gameStatus": "WAITING",
                                "currentPlayers": 1,
                                "maxPlayers": 2
                            }
                        ],
                        "timestamp": "2025-09-15T17:25:00"
                    }
                    """
                                            ),
                                            @ExampleObject(
                                                    name = "빈 목록",
                                                    value = """
                    {
                        "success": true,
                        "message": null,
                        "data": [],
                        "timestamp": "2025-09-15T17:25:00"
                    }
                    """
                                            )
                                    }
                            ))
            }
    )
    @GetMapping("/rooms")
    public ResponseEntity<ApiResponse<List<RoomListResponse>>> getRooms(
            @RequestParam(required = false) Integer communityType,
            @RequestParam(required = false, defaultValue = "false") Boolean includePrivate,
            @RequestParam(required = false) String gameStatus,
            @RequestHeader(value = "Authorization", required = false)String authHeader){

        try {
            log.info("방 목록 조회 API 호출 - 타입: {}, 비밀방포함: {}, 상태: {}",
                    communityType, includePrivate, gameStatus);

            // 🔥 인증된 사용자라면 토큰에서 userId 추출
            Long currentUserId = null;
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                try {
                    String token = authHeader.replace("Bearer ", "");
                    currentUserId = jwtTokenProvider.getUserId(token);
                } catch (Exception e) {
                    log.warn("토큰 파싱 실패, 익명 사용자로 처리: {}", e.getMessage());
                }
            }

            List<RoomListResponse> rooms = communityRoomQueryService.getRooms(
                    communityType, includePrivate, gameStatus, currentUserId);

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
    @Operation(
            summary = "방 참가",
            description = "방에 참가합니다. 소개팅방의 경우 캐릭터 프로필이 필요하며, 참가 후 방 제목과 커뮤니티별 상세 정보가 반환됩니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "방 참가 성공",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "토론방 참가 성공",
                                                    value = """
                {
                    "success": true,
                    "message": null,
                    "data": {
                        "success": true,
                        "message": "방 참가가 완료되었습니다.",
                        "roomIdx": 14,
                        "participantId": null,
                        "joinedAt": "2025-09-16T17:30:00",
                        "gameStatus": "WAITING",
                        "currentPlayers": 2,
                        "maxPlayers": 2,
                        "canStart": false,
                        "roomTitle": "물복 vs 딱복 토론방",
                        "roomType": "DEBATE",
                        "topicTitle": "물복 VS 딱복",
                        "positionA": "물복",
                        "positionB": "딱복",
                        "hostPosition": "A",
                        "meetingTheme": null
                    },
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            ),
                                            @ExampleObject(
                                                    name = "소개팅방 참가 성공",
                                                    value = """
                {
                    "success": true,
                    "message": null,
                    "data": {
                        "success": true,
                        "message": "방 참가가 완료되었습니다.",
                        "roomIdx": 20,
                        "participantId": null,
                        "joinedAt": "2025-09-16T17:30:00",
                        "gameStatus": "WAITING",
                        "currentPlayers": 2,
                        "maxPlayers": 2,
                        "canStart": true,
                        "roomTitle": "아늑한 카페 소개팅방",
                        "roomType": "DATE",
                        "topicTitle": null,
                        "positionA": null,
                        "positionB": null,
                        "hostPosition": null,
                        "meetingTheme": "cafe"
                    },
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            ),
                                            @ExampleObject(
                                                    name = "뒷담방 참가 성공",
                                                    value = """
                {
                    "success": true,
                    "message": null,
                    "data": {
                        "success": true,
                        "message": "방 참가가 완료되었습니다.",
                        "roomIdx": 15,
                        "participantId": null,
                        "joinedAt": "2025-09-16T17:30:00",
                        "gameStatus": "WAITING",
                        "currentPlayers": 1,
                        "maxPlayers": 2,
                        "canStart": false,
                        "roomTitle": "자유로운 뒷담방",
                        "roomType": "GOSSIP",
                        "topicTitle": null,
                        "positionA": null,
                        "positionB": null,
                        "hostPosition": null,
                        "meetingTheme": null
                    },
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            )
                                    }
                            )),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "400",
                            description = "참가 실패 - 잘못된 요청",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "방이 가득참",
                                                    value = """
                {
                    "success": false,
                    "message": "방이 가득 찼습니다.",
                    "data": null,
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            ),
                                            @ExampleObject(
                                                    name = "잘못된 비밀번호",
                                                    value = """
                {
                    "success": false,
                    "message": "비밀번호가 일치하지 않습니다.",
                    "data": null,
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            ),
                                            @ExampleObject(
                                                    name = "이미 참가한 방",
                                                    value = """
                {
                    "success": false,
                    "message": "이미 참가한 방입니다.",
                    "data": null,
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                            )
                                    }
                            )),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "404",
                            description = "방을 찾을 수 없음",
                            content = @Content(mediaType = "application/json",
                                    examples = @ExampleObject(
                                            value = """
                {
                    "success": false,
                    "message": "존재하지 않는 방입니다.",
                    "data": null,
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                    )
                            )),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "409",
                            description = "게임 진행 중 참가 불가",
                            content = @Content(mediaType = "application/json",
                                    examples = @ExampleObject(
                                            value = """
                {
                    "success": false,
                    "message": "참가할 수 없는 방 상태입니다. 현재 상태: IN_PROGRESS",
                    "data": null,
                    "timestamp": "2025-09-16T17:30:00"
                }
                """
                                    )
                            ))
            }
    )
    @PostMapping("/rooms/{roomId}/join")
    public ResponseEntity<ApiResponse<JoinRoomResponse>> joinRoom(
            @Parameter(description = "참가할 방 ID", example = "124")
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authHeader,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "방 참가 요청 정보",
                    content = @Content(
                            mediaType = "application/json",
                            examples = {
                                    @ExampleObject(
                                            name = "일반 방 참가",
                                            value = """
                        {
                            "participantMonstersIdx": 2,
                            "password": "1234"
                        }
                        """
                                    ),
                                    @ExampleObject(
                                            name = "소개팅방 참가",
                                            value = """
                        {
                            "participantMonstersIdx": 5,
                            "characterProfile": {
                                "hobby": "음악감상",
                                "values": "책임감",
                                "job": "개발자",
                                "age": 25,
                                "gender": "MALE"
                            }
                        }
                        """
                                    )
                            }
                    )
            )
            @RequestBody @Valid JoinRoomRequest request) {

        try {
            log.info("방 참가 API 호출 - 방 ID: {}, 몬스터 ID: {}",
                    roomId, request.getParticipantMonstersIdx());

            String token = authHeader.replace("Bearer ", "");
            Long currentUserId = jwtTokenProvider.getUserId(token);

            JoinRoomResponse response = roomParticipationService.joinRoom(roomId, request, currentUserId);
            return ResponseEntity.ok(ApiResponse.success(response, "방 참가가 완료되었습니다."));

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
     * 방 상세 정보 조회 API
     * GET /api/community/rooms/{roomId}/detail
     */
    @Operation(
            summary = "방 상세 정보 조회",
            description = "방의 상세 정보를 조회합니다. 호스트 정보, 몬스터 정보, 커뮤니티 타입별 추가 정보를 포함합니다.",
            responses = {
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "200",
                            description = "방 상세 정보 조회 성공",
                            content = @Content(mediaType = "application/json",
                                    examples = {
                                            @ExampleObject(
                                                    name = "토론방 상세 정보",
                                                    value = """
                        {
                            "success": true,
                            "message": null,
                            "data": {
                                "roomIdx": 123,
                                "roomTitle": "물복 vs 딱복 토론방",
                                "roomDetail": "재미있는 토론을 즐겨보세요!",
                                "communityType": 1,
                                "roomTypeDisplay": "DEBATE",
                                "isPrivate": false,
                                "createdAt": "2025-09-22T13:30:00",
                                "hostInfo": {
                                    "userId": 1,
                                    "nickname": "김철수",
                                    "imageUrl": "https://example.com/profile1.jpg",
                                    "monster": {
                                        "monsterIdx": 2,
                                        "monsterName": "철수몬",
                                        "monsterType": 1,
                                        "level": 15
                                    }
                                },
                                "debateInfo": {
                                    "topicTitle": "물복 VS 딱복",
                                    "positionA": "물복이 더 귀엽다",
                                    "positionB": "딱복이 더 귀엽다",
                                    "hostPosition": "A"
                                },
                                "datingInfo": null
                            },
                            "timestamp": "2025-09-22T13:24:00"
                        }
                        """
                                            ),
                                            @ExampleObject(
                                                    name = "소개팅방 상세 정보",
                                                    value = """
                        {
                            "success": true,
                            "message": null,
                            "data": {
                                "roomIdx": 124,
                                "roomTitle": "아늑한 카페 소개팅",
                                "roomDetail": "편안한 분위기에서 만나요",
                                "communityType": 2,
                                "roomTypeDisplay": "DATE",
                                "isPrivate": false,
                                "createdAt": "2025-09-22T14:00:00",
                                "hostInfo": {
                                    "userId": 2,
                                    "nickname": "이영희",
                                    "imageUrl": "https://example.com/profile2.jpg",
                                    "monster": {
                                        "monsterIdx": 3,
                                        "monsterName": "영희몬",
                                        "monsterType": 2,
                                        "level": 12
                                    }
                                },
                                "debateInfo": null,
                                "datingInfo": {
                                    "meetingTheme": "cafe",
                                    "characterProfiles": {
                                        "room:124:host:character": {
                                            "hobby": "독서",
                                            "values": "성실함",
                                            "job": "디자이너",
                                            "age": 28,
                                            "gender": "FEMALE"
                                        }
                                    }
                                }
                            },
                            "timestamp": "2025-09-22T13:24:00"
                        }
                        """
                                            )
                                    }
                            )
                    ),
                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
                            responseCode = "404",
                            description = "방을 찾을 수 없음"
                    )
            }
    )
    @GetMapping("/rooms/{roomId}/detail")
    public ResponseEntity<ApiResponse<RoomDetailResponse>> getRoomDetail(
            @Parameter(description = "조회할 방 ID", example = "123")
            @PathVariable Long roomId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {

        try {
            log.info("방 상세 정보 조회 API 호출 - roomId: {}", roomId);

            // 토큰에서 사용자 ID 추출 (선택사항)
            Long currentUserId = null;

            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                try {
                    String token = authHeader.replace("Bearer ", "");
                    currentUserId = jwtTokenProvider.getUserId(token);
                } catch (Exception e) {
                    log.warn("토큰 파싱 실패, 익명 사용자로 처리: {}", e.getMessage());
                }
            }

            RoomDetailResponse response = communityRoomQueryService.getRoomDetail(roomId, currentUserId);
            return ResponseEntity.ok(ApiResponse.success(response));

        } catch (IllegalArgumentException e) {
            log.warn("방 상세 정보 조회 실패 - roomId: {}, 오류: {}", roomId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            log.error("방 상세 정보 조회 실패 - roomId: {}", roomId, e);
            return ResponseEntity.internalServerError()
                    .body(ApiResponse.error("방 상세 정보 조회 중 오류가 발생했습니다."));
        }
    }

    /**
     * 방 나가기 API
     * DELETE /api/community/rooms/{roomId}/leave
     */
//    @Operation(summary = "방 나가기", description = "방에서 나갑니다.",
//        responses = {
//                @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                        responseCode = "200",
//                        description = "방 나가기 성공",
//                        content = @Content(mediaType = "application/json",
//                                examples = @ExampleObject(
//                                        value = """
//                {
//                    "success": true,
//                    "message": "게임방에서 나갔습니다",
//                    "data": {
//                        "roomId": 123,
//                        "leftAt": "2025-09-15T17:10:00Z",
//                        "remainingParticipants": 0,
//                        "roomStatus": "WAITING"
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                )
//                        )),
//                @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                        responseCode = "400",
//                        description = "게임 진행 중 나가기 불가",
//                        content = @Content(mediaType = "application/json",
//                                examples = @ExampleObject(
//                                        value = """
//                {
//                    "success": false,
//                    "message": "게임이 진행 중일 때는 나갈 수 없습니다",
//                    "data": {
//                        "error": "GAME_IN_PROGRESS",
//                        "roomId": 123,
//                        "currentStatus": "IN_PROGRESS",
//                        "canLeave": false
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                )
//                        )),
//                @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                        responseCode = "403",
//                        description = "방장은 나가기 불가 (방 삭제 필요)",
//                        content = @Content(mediaType = "application/json",
//                                examples = @ExampleObject(
//                                        value = """
//                {
//                    "success": false,
//                    "message": "방장은 방을 삭제해야 합니다",
//                    "data": {
//                        "error": "HOST_CANNOT_LEAVE",
//                        "roomId": 123,
//                        "isHost": true,
//                        "alternativeAction": "DELETE_ROOM"
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                )
//                        )),
//                @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                        responseCode = "404",
//                        description = "방을 찾을 수 없음",
//                        content = @Content(mediaType = "application/json",
//                                examples = @ExampleObject(
//                                        value = """
//                {
//                    "success": false,
//                    "message": "존재하지 않는 방입니다",
//                    "data": null,
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                )
//                        ))
//        })
//    @DeleteMapping("/rooms/{roomId}/leave")
//    public ResponseEntity<ApiResponse<String>> leaveRoom(@PathVariable Long roomId,
//                                                         @RequestHeader("Authorization") String authHeader) {
//
//        try {
//
//            String token = authHeader.replace("Bearer ", "");
//            Long currentUserId = jwtTokenProvider.getUserId(token);
//
//            log.info("방 나가기 API 호출 - 방 ID: {}, 나가는 참가자: {}", roomId, currentUserId);
//
//            roomParticipationService.leaveRoom(roomId, currentUserId);
//            return ResponseEntity.ok(ApiResponse.success("방에서 나가기가 완료되었습니다."));
//
//        } catch (IllegalArgumentException e) {
//            log.warn("방 나가기 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
//            return ResponseEntity.badRequest()
//                    .body(ApiResponse.error(e.getMessage()));
//        } catch (Exception e) {
//            log.error("방 나가기 실패 - 방 ID: {}", roomId, e);
//            return ResponseEntity.internalServerError()
//                    .body(ApiResponse.error("방 나가기 처리 중 오류가 발생했습니다."));
//        }
//    }
//
//
//    @Operation(summary = "준비 상태 변경",
//            description = "준비 상태를 토글합니다.",
//            responses = {
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "200",
//                            description = "준비 상태 변경 성공",
//                            content = @Content(mediaType = "application/json",
//                                    examples = {
//                                            @ExampleObject(
//                                                    name = "준비 완료 상태로 변경",
//                                                    value = """
//                    {
//                        "success": true,
//                        "message": null,
//                        "data": {
//                            "canStart": true,
//                            "participantCount": 2,
//                            "allReady": true,
//                            "userId": 3,
//                            "ready": true
//                        },
//                        "timestamp": "2025-09-15T17:16:00"
//                    }
//                    """
//                                            ),
//                                            @ExampleObject(
//                                                    name = "준비 해제 상태로 변경",
//                                                    value = """
//                    {
//                        "success": true,
//                        "message": null,
//                        "data": {
//                            "canStart": false,
//                            "participantCount": 2,
//                            "allReady": false,
//                            "userId": 3,
//                            "ready": false
//                        },
//                        "timestamp": "2025-09-15T17:16:00"
//                    }
//                    """
//                                            )
//                                    }
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "400",
//                            description = "준비 상태 변경 실패",
//                            content = @Content(mediaType = "application/json",
//                                    examples = {
//                                            @ExampleObject(
//                                                    name = "게임 진행 중",
//                                                    value = """
//                    {
//                        "success": false,
//                        "message": "게임이 진행 중일 때는 준비 상태를 변경할 수 없습니다",
//                        "data": {
//                            "roomId": 14,
//                            "gameStatus": "IN_PROGRESS"
//                        },
//                        "timestamp": "2025-09-15T17:16:00"
//                    }
//                    """
//                                            ),
//                                            @ExampleObject(
//                                                    name = "방에 참가하지 않음",
//                                                    value = """
//                    {
//                        "success": false,
//                        "message": "방에 참가하지 않은 사용자입니다",
//                        "data": {
//                            "roomId": 14,
//                            "userId": 3
//                        },
//                        "timestamp": "2025-09-15T17:16:00"
//                    }
//                    """
//                                            )
//                                    }
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "404",
//                            description = "방을 찾을 수 없음",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": false,
//                    "message": "존재하지 않는 방입니다",
//                    "data": null,
//                    "timestamp": "2025-09-15T17:16:00"
//                }
//                """
//                                    )
//                            ))
//            })
//
//    @PostMapping("/rooms/{roomId}/ready")
//    public ResponseEntity<ApiResponse<Map<String, Object>>> toggleReady(
//            @PathVariable Long roomId,
//            @RequestHeader("Authorization") String authHeader) {
//
//        try {
//            String token = authHeader.replace("Bearer ", "");
//            Long currentUserId = jwtTokenProvider.getUserId(token);
//
//            log.info("준비 상태 토글 API 호출 - 방 ID: {}, 참가자 ID :{}", roomId, currentUserId);
//
//            Map<String, Object> result = roomParticipationService.toggleReady(roomId, currentUserId);
//            return ResponseEntity.ok(ApiResponse.success(result));
//
//        } catch (IllegalArgumentException e) {
//            log.warn("준비 상태 토글 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
//            return ResponseEntity.badRequest()
//                    .body(ApiResponse.error(e.getMessage()));
//        } catch (Exception e) {
//            log.error("준비 상태 토글 실패 - 방 ID: {}", roomId, e);
//            return ResponseEntity.internalServerError()
//                    .body(ApiResponse.error("준비 상태 변경 중 오류가 발생했습니다."));
//        }
//    }
//
//    @Operation(summary = "게임 시작",
//            description = "방장이 게임을 시작합니다.",
//            responses = {
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "200",
//                            description = "게임 시작 성공",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": true,
//                    "message": null,
//                    "data": {
//                        "roomId": 14,
//                        "status": "IN_PROGRESS",
//                        "startedAt": "2025-09-15T17:10:00",
//                        "message": "게임이 시작되었습니다!",
//                        "gameType": 2
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "400",
//                            description = "게임 시작 불가",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": false,
//                    "message": "모든 참가자가 준비되지 않았습니다",
//                    "data": null,
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "403",
//                            description = "권한 없음 (방장만 시작 가능)",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": false,
//                    "message": "방장만 게임을 시작할 수 있습니다",
//                    "data": null,
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            ))
//            })
//    @PostMapping("/rooms/{roomId}/start")
//    public ResponseEntity<ApiResponse<Map<String, Object>>> startGame(
//            @PathVariable Long roomId,
//            @RequestHeader("Authorization") String authHeader) {
//
//        try {
//
//            String token = authHeader.replace("Bearer ", "");
//            Long currentUserId = jwtTokenProvider.getUserId(token);
//
//            log.info("게임 시작 API 호출 - 방 ID: {}, 방장 ID:{}", roomId, currentUserId);
//
//            Map<String, Object> result = roomParticipationService.startGame(roomId, currentUserId);
//            return ResponseEntity.ok(ApiResponse.success(result));
//
//        } catch (IllegalArgumentException e) {
//            log.warn("게임 시작 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
//            return ResponseEntity.badRequest()
//                    .body(ApiResponse.error(e.getMessage()));
//        } catch (Exception e) {
//            log.error("게임 시작 실패 - 방 ID: {}", roomId, e);
//            return ResponseEntity.internalServerError()
//                    .body(ApiResponse.error("게임 시작 처리 중 오류가 발생했습니다."));
//        }
//    }
//
//    @Operation(summary = "방 삭제",
//            description = "방장이 방을 삭제합니다.",
//            responses = {
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "200",
//                            description = "방 삭제 성공",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": true,
//                    "message": "게임방이 삭제되었습니다",
//                    "data": {
//                        "roomId": 123,
//                        "deletedAt": "2025-09-15T17:10:00Z",
//                        "notifiedUsers": [200, 300]
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "403",
//                            description = "권한 없음 (방장만 삭제 가능)",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": false,
//                    "message": "방장만 방을 삭제할 수 있습니다",
//                    "data": {
//                        "error": "NOT_HOST",
//                        "roomId": 123,
//                        "currentUserId": 200,
//                        "hostUserId": 100
//                    },
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            )),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "404",
//                            description = "방을 찾을 수 없음",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                {
//                    "success": false,
//                    "message": "존재하지 않는 방입니다",
//                    "data": null,
//                    "timestamp": "2025-09-15T17:10:00"
//                }
//                """
//                                    )
//                            ))
//            })
//
//    @DeleteMapping("/rooms/{roomId}")
//    public ResponseEntity<ApiResponse<String>> deleteRoom(
//            @PathVariable Long roomId,
//            @RequestHeader("Authorization") String authHeader) {
//
//        try {
//            String token = authHeader.replace("Bearer ", "");
//            Long currentUserId = jwtTokenProvider.getUserId(token);
//
//            log.info("방 삭제 API 호출 - 방 ID: {}, 삭제한 방장 ID: {}", roomId, currentUserId);
//
////            Long currentUserId = getCurrentUserId(); // TODO: 실제 인증 로직
////            Long currentUserId = 1L;// TODO: 실제 인증 로직
//
//            // 방장 권한 확인
//            CommunityRoom room = communityRoomRepository.findById(roomId)
//                    .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));
//
//            if (!room.getUsersIdx().equals(currentUserId)) {
//                throw new IllegalArgumentException("방장만 방을 삭제할 수 있습니다.");
//            }
//
//            // 방 비활성화 (논리적 삭제)
//            room.setIsActive(false);
//            communityRoomRepository.save(room);
//
//            // Redis 데이터 정리
//            redisGameSessionService.clearSessionData(roomId);
//            redisRoomStatusService.clearRoomStatusData(roomId);
//
//            // 소개팅방인 경우 캐릭터 프로필도 정리
//            if (room.getCommunityType() == 2) {
//                String hostKey = RedisCharacterProfileService.generateHostCharacterKey(roomId);
//                redisCharacterProfileService.deleteCharacterProfile(hostKey);
//            }
//
//            return ResponseEntity.ok(ApiResponse.success("방이 삭제되었습니다."));
//
//        } catch (IllegalArgumentException e) {
//            log.warn("방 삭제 실패 - 방 ID: {}, 오류: {}", roomId, e.getMessage());
//            return ResponseEntity.badRequest()
//                    .body(ApiResponse.error(e.getMessage()));
//        } catch (Exception e) {
//            log.error("방 삭제 실패 - 방 ID: {}", roomId, e);
//            return ResponseEntity.internalServerError()
//                    .body(ApiResponse.error("방 삭제 처리 중 오류가 발생했습니다."));
//        }
//    }
//
//    @PatchMapping("/rooms/{roomId}/settings")
//    @Operation(summary = "방장 방 정보 수정",
//            description = "방장이 방의 설정을 수정합니다. 커뮤니티 타입별로 수정 가능한 필드가 다릅니다.",
//            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(
//                    description = "방 수정 요청 데이터",
//                    content = @Content(mediaType = "application/json",
//                            examples = {
//                                    @ExampleObject(name = "소개팅방 전체 수정",
//                                            value = """
//                    {
//                        "hostMonstersIdx": 5,
//                        "roomTitle": "멋진 소개팅방",
//                        "roomDetail": "새로 수정된 설명입니다.",
//                        "isPrivate": true,
//                        "password": "secret123",
//                        "meetingThemeIdx": 2,
//                        "hostCharacterProfile": {
//                            "hobby": "여행",
//                            "values": "성실함",
//                            "job": "디자이너",
//                            "age": 28,
//                            "gender": "FEMALE"
//                        }
//                    }
//                    """),
//                                    @ExampleObject(name = "소개팅방 부분 수정",
//                                            value = """
//                    {
//                        "roomDetail": "새로 또 다시 수정된 설명입니다.",
//                        "isPrivate": false,
//                        "meetingThemeIdx": 3
//                    }
//                    """),
//                                    @ExampleObject(name = "토론방 전체 수정",
//                                            value = """
//                    {
//                        "hostMonstersIdx": 7,
//                        "roomTitle": "업데이트된 토론방",
//                        "roomDetail": "새로운 토론방 설명입니다",
//                        "isPrivate": true,
//                        "password": "debate123",
//                        "debateMode": "USER_CHOICE",
//                        "topicSelectionType": "DIRECT",
//                        "debateTopicIdx": 5,
//                        "hostPosition": "B"
//                    }
//                    """),
//                                    @ExampleObject(name = "토론방 부분 수정",
//                                            value = """
//                    {
//                        "debateMode": "MONSTER_FREE",
//                        "topicSelectionType": "RANDOM"
//                    }
//                    """),
//                                    @ExampleObject(name = "뒷담방 수정",
//                                            value = """
//                    {
//                        "roomTitle": "새 뒷담방 제목",
//                        "roomDetail": "업데이트된 설명입니다",
//                        "isPrivate": false
//                    }
//                    """)
//                            })),
//            responses = {
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "200",
//                            description = "방 정보 수정 성공",
//                            content = @Content(mediaType = "application/json",
//                                    examples = {
//                                            @ExampleObject(name = "소개팅방 수정 성공",
//                                                    value = """
//                            {
//                                "success": true,
//                                "message": null,
//                                "data": "방 정보가 수정되었습니다.",
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """),
//                                            @ExampleObject(name = "토론방 수정 성공",
//                                                    value = """
//                            {
//                                "success": true,
//                                "message": null,
//                                "data": "방 정보가 수정되었습니다.",
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """)
//                                    })),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "400",
//                            description = "잘못된 요청 (권한 없음, 유효하지 않은 데이터)",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "방장만 수정할 수 있습니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """))),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "404",
//                            description = "존재하지 않는 방",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "존재하지 않는 방입니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """))),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "500",
//                            description = "서버 내부 오류",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "서버 오류가 발생했습니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """)))
//            })
//    public ResponseEntity<ApiResponse<String>> updateRoomSettings(
//            @PathVariable Long roomId,
//            @RequestBody @Valid RoomUpdateRequest request,
//            @RequestHeader("Authorization") String authHeader
//            ) {
//
//        String token = authHeader.replace("Bearer ", "");
//        Long currentUserId = jwtTokenProvider.getUserId(token);
//
//        roomUpdateService.updateRoom(roomId, currentUserId, request);
//
//        return ResponseEntity.ok(ApiResponse.success("방 정보가 수정되었습니다."));
//    }
//
//
//    @PatchMapping("/rooms/{roomId}/participants/me")
//    @Operation(summary = "참가자 본인 정보 수정",
//            description = "참가자가 자신의 몬스터 및 페르소나를 수정합니다. 커뮤니티 타입별로 수정 가능한 범위가 다릅니다.",
//            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(
//                    description = "참가자 정보 수정 요청",
//                    content = @Content(mediaType = "application/json",
//                            examples = {
//                                    @ExampleObject(name = "토론방/뒷담방 - 몬스터만 변경",
//                                            value = """
//                            {
//                                "monsterId": 8
//                            }
//                            """),
//                                    @ExampleObject(name = "소개팅방 - 몬스터 + 페르소나 변경",
//                                            value = """
//                            {
//                                "monsterId": 6,
//                                "characterProfile": {
//                                    "hobby": "독서",
//                                    "values": "정직함",
//                                    "job": "교사",
//                                    "age": 27,
//                                    "gender": "FEMALE"
//                                }
//                            }
//                            """),
//                                    @ExampleObject(name = "소개팅방 - 페르소나만 변경",
//                                            value = """
//                            {
//                                "characterProfile": {
//                                    "hobby": "영화감상",
//                                    "values": "유머",
//                                    "job": "개발자",
//                                    "age": 26,
//                                    "gender": "MALE"
//                                }
//                            }
//                            """)
//                            })),
//            responses = {
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "200",
//                            description = "참가자 정보 수정 성공",
//                            content = @Content(mediaType = "application/json",
//                                    examples = {
//                                            @ExampleObject(name = "소개팅방 참가자 수정 성공",
//                                                    value = """
//                            {
//                                "success": true,
//                                "message": null,
//                                "data": "참가자 정보가 수정되었습니다.",
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """),
//                                            @ExampleObject(name = "토론방 참가자 수정 성공",
//                                                    value = """
//                            {
//                                "success": true,
//                                "message": null,
//                                "data": "참가자 정보가 수정되었습니다.",
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """)
//                                    })),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "400",
//                            description = "잘못된 요청 (참가하지 않은 방, 유효하지 않은 데이터)",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "참가하지 않은 방입니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """))),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "404",
//                            description = "존재하지 않는 방 또는 참가자",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "존재하지 않는 방입니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """))),
//                    @io.swagger.v3.oas.annotations.responses.ApiResponse(
//                            responseCode = "500",
//                            description = "서버 내부 오류",
//                            content = @Content(mediaType = "application/json",
//                                    examples = @ExampleObject(
//                                            value = """
//                            {
//                                "success": false,
//                                "message": "참가자 정보 수정 중 오류가 발생했습니다.",
//                                "data": null,
//                                "timestamp": "2025-09-16T09:30:00"
//                            }
//                            """)))
//            })
//    public ResponseEntity<ApiResponse<String>> updateMyParticipantInfo(
//            @Parameter(description = "방 ID") @PathVariable Long roomId,
//            @Parameter(description = "참가자 수정 요청")
//            @RequestBody ParticipantUpdateRequest request,
//            @RequestHeader("Authorization") String authHeader) {
//
//        try {
////            Long currentUserId = getCurrentUserId(); // 현재 로그인한 사용자 ID
////            Long currentUserId = 3L; // 현재 로그인한 사용자 ID
//
//            String token = authHeader.replace("Bearer ", "");
//            Long currentUserId = jwtTokenProvider.getUserId(token);
//
//            participantUpdateService.updateParticipant(roomId, currentUserId, request);
//
//            return ResponseEntity.ok(ApiResponse.success("참가자 정보가 수정되었습니다."));
//
//        } catch (IllegalArgumentException e) {
//            return ResponseEntity.badRequest()
//                    .body(ApiResponse.error(e.getMessage()));
//        } catch (Exception e) {
//            return ResponseEntity.internalServerError()
//                    .body(ApiResponse.error("참가자 정보 수정 중 오류가 발생했습니다."));
//        }
//    }
}
