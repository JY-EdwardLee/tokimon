package com.example.chatbotpet.backend.domain.community.service;


import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 커뮤니티 방 조회 전용 서비스 (Redis + DB 결합)
 */
@Service
@Slf4j
public class CommunityRoomQueryService {

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisRoomStatusService redisRoomStatusService;  // ✅ Redis 서비스 추가
    private final RedisGameSessionService redisGameSessionService;

    public CommunityRoomQueryService(CommunityRoomRepository communityRoomRepository,
                                     RedisRoomStatusService redisRoomStatusService,
                                     RedisGameSessionService redisGameSessionService) {  // ✅ 생성자 수정
        this.communityRoomRepository = communityRoomRepository;
        this.redisRoomStatusService = redisRoomStatusService;
        this.redisGameSessionService = redisGameSessionService;
    }

    /**
     * 방 목록 조회 (Redis 상태 + DB 필터링 결합)
     * gameStatus 파라미터 추가!
     */
    public List<RoomListResponse> getRooms(Integer communityType, Boolean includePrivate, String gameStatus, Long userId) {

        log.info("방 목록 조회 - 타입: {}, 비밀방포함: {}, 상태: {}",
                communityType, includePrivate, gameStatus);

        // 1. DB에서 기본 필터링된 방 목록 조회
        Boolean includePrivateValue = includePrivate != null ? includePrivate : false;
        List<CommunityRoom> rooms = communityRoomRepository.findRoomsWithFilters(
                communityType, includePrivateValue);

        log.info("DB 조회 결과: {} 개 방", rooms.size());

        // 2. Redis 상태 필터링 (gameStatus가 있는 경우)
        if (gameStatus != null) {
            Set<String> statusRoomIds = redisRoomStatusService.getRoomIdsByStatus(gameStatus);
            log.info("Redis에서 {} 상태인 방: {} 개", gameStatus, statusRoomIds.size());

            // DB 결과와 Redis 상태의 교집합 필터링
            rooms = rooms.stream()
                    .filter(room -> statusRoomIds.contains(room.getIdx().toString()))
                    .collect(Collectors.toList());

            log.info("상태 필터링 후: {} 개 방", rooms.size());
        }

        // 3. Entity → DTO 변환
        return rooms.stream()
                .map(room -> convertToRoomListResponse(room, gameStatus))
                .collect(Collectors.toList());
    }

    /**
     * CommunityRoom 엔티티를 RoomListResponse DTO로 변환
     */
    private RoomListResponse convertToRoomListResponse(CommunityRoom room, String filterStatus) {

        // 상태 필터가 있으면 해당 상태 사용, 없으면 Redis에서 조회
        String actualStatus = filterStatus != null ?
                filterStatus : redisRoomStatusService.getCurrentRoomStatus(room.getIdx());

        Long participantCount = redisGameSessionService.getParticipantCount(room.getIdx());

        return RoomListResponse.builder()
                .roomIdx(room.getIdx())
                .roomTitle(room.getRoomTitle())
                .roomDetail(room.getRoomDetail())
                .communityType(room.getCommunityType())
                .roomTypeDisplay(getRoomTypeDisplay(room.getCommunityType()))
                .isPrivate(room.getIsPrivate())
                .hasPassword(room.getPassword() != null && !room.getPassword().isEmpty())
                .createdAt(room.getCreatedAt())
                .hostUserId(room.getUsersIdx())
                .hostMonsterId(room.getHostMonstersIdx())
                .gameStatus(actualStatus)    // Redis에서 실제 상태 반영
                .currentPlayers(participantCount.intValue() + 1)           // TODO: 실제 참가자 수 계산
                .maxPlayers(2)               // 모든 방 정원 2명 고정
                .build();
    }

    /**
     * 커뮤니티 타입을 표시용 문자열로 변환
     */
    private String getRoomTypeDisplay(Integer communityType) {
        return switch (communityType) {
            case 1 -> "DEBATE";
            case 2 -> "DATE";
            case 3 -> "GOSSIP";
            default -> "UNKNOWN";
        };
    }




}
