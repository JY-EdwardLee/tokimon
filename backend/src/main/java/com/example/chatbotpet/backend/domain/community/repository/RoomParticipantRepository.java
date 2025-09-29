package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Slf4j
public class RoomParticipantRepository {

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisRoomStatusService redisRoomStatusService;

    public RoomParticipantRepository(CommunityRoomRepository communityRoomRepository,
                                     RedisRoomStatusService redisRoomStatusService) {
        this.communityRoomRepository = communityRoomRepository;
        this.redisRoomStatusService = redisRoomStatusService;
    }

    /**
     * 방 목록 조회 (Redis 상태 + DB 필터링 결합)
     * @param communityType 커뮤니티 타입 (1: 토론, 2: 소개팅, 3: 뒷담)
     * @param includePrivate 비밀방 포함 여부
     * @param gameStatus 게임 상태 ("WAITING", "IN_PROGRESS", "FINISHED")
     * @return 방 목록 응답 DTO 리스트
     */
    public List<RoomListResponse> getRooms(Integer communityType, Boolean includePrivate, String gameStatus) {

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
                .gameStatus(actualStatus)   // Redis에서 가져온 실제 상태
                .currentPlayers(1)          // TODO: 실제 참가자 수 계산
                .maxPlayers(2)              // 모든 방 정원 2명 고정
                .build();
    }

    /**
     * 커뮤니티 타입을 표
     * 시용 문자열로 변환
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
