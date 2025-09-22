package com.example.chatbotpet.backend.domain.community.service;


import com.example.chatbotpet.backend.domain.community.dto.response.RoomDetailResponse;
import com.example.chatbotpet.backend.domain.community.dto.response.RoomListResponse;
import com.example.chatbotpet.backend.domain.community.entity.*;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.*;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 커뮤니티 방 조회 전용 서비스 (Redis + DB 결합)
 */
@Service
@Slf4j
@AllArgsConstructor
public class CommunityRoomQueryService {

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisRoomStatusService redisRoomStatusService;  // ✅ Redis 서비스 추가
    private final RedisGameSessionService redisGameSessionService;
    private final RoomDebateRepository roomDebateRepository;
    private final RoomMeetingRepository roomMeetingRepository;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final UsersRepository usersRepository;
    private final UserMonstersRepository userMonstersRepository;
    private final DebateTopicsRepository debateTopicsRepository;
    private final MeetingThemeRepository meetingThemeRepository;
//    public CommunityRoomQueryService(CommunityRoomRepository communityRoomRepository,
//                                     RedisRoomStatusService redisRoomStatusService,
//                                     RedisGameSessionService redisGameSessionService,
//                                     RoomDebateRepository roomDebateRepository,
//                                     RoomMeetingRepository roomMeetingRepository,
//                                     RedisCharacterProfileService redisCharacterProfileService) {
//        // ✅ 생성자 수정
//        this.communityRoomRepository = communityRoomRepository;
//        this.redisRoomStatusService = redisRoomStatusService;
//        this.redisGameSessionService = redisGameSessionService;
//        this.roomDebateRepository = roomDebateRepository;
//        this.roomMeetingRepository = roomMeetingRepository;
//        this.redisCharacterProfileService = redisCharacterProfileService;
//    }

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
     * 방 상세 정보 조회
     * @param roomId 방 ID
     * @param currentUserId 현재 사용자 ID (권한 체크용)
     * @return 방 상세 정보
     */
    public RoomDetailResponse getRoomDetail(Long roomId, Long currentUserId) {
        log.info("방 상세 정보 조회 시작 - roomId: {}, userId: {}", roomId, currentUserId);

        // 1. 기본 방 정보 조회
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        // 2. 호스트 사용자 정보 조회 (Long usersIdx 사용)
        Users hostUser = usersRepository.findById(room.getUsersIdx())
                .orElseThrow(() -> new IllegalArgumentException("방장 정보를 찾을 수 없습니다."));

        // 3. 호스트 몬스터 정보 조회 (Long hostMonstersIdx 사용)
        UserMonsters hostMonster = userMonstersRepository.findById(room.getHostMonstersIdx())
                .orElseThrow(() -> new IllegalArgumentException("방장 몬스터 정보를 찾을 수 없습니다."));

        // 4. 기본 응답 빌드
        RoomDetailResponse.RoomDetailResponseBuilder responseBuilder = RoomDetailResponse.builder()
                .roomIdx(room.getIdx())
                .roomTitle(room.getRoomTitle())
                .roomDetail(room.getRoomDetail())
                .communityType(room.getCommunityType())
                .roomTypeDisplay(getRoomTypeDisplay(room.getCommunityType()))
                .isPrivate(room.getIsPrivate())
                .createdAt(room.getCreatedAt())
                .hostInfo(RoomDetailResponse.HostInfo.builder()
                        .userId(hostUser.getId())
                        .nickname(hostUser.getNickname())
                        .imageUrl(hostUser.getImageUrl())
                        .monster(RoomDetailResponse.MonsterInfo.builder()
                                .monsterIdx(hostMonster.getId())
                                .monsterName(hostMonster.getMonsterName())
                                .monsterType(hostMonster.getType())
                                .level(hostMonster.getLevel())
                                .build())
                        .build());

        // 5. 커뮤니티 타입별 추가 정보
        if (room.getCommunityType() == 1) { // 토론방
            addDebateInfo(responseBuilder, room.getIdx());
        } else if (room.getCommunityType() == 2) { // 소개팅방
            addDatingInfo(responseBuilder, room.getIdx());
        }

        log.info("방 상세 정보 조회 완료 - roomId: {}", roomId);
        return responseBuilder.build();
    }

    private void addDebateInfo(RoomDetailResponse.RoomDetailResponseBuilder responseBuilder, Long roomIdx) {
        // RoomDebate 정보 조회
        Optional<RoomDebate> roomDebateOpt = roomDebateRepository.findByCommunityRoomIdx(roomIdx);

        if (roomDebateOpt.isPresent()) {
            RoomDebate roomDebate = roomDebateOpt.get();

            // DebateTopics 조회 (Long debateTopicIdx 사용)
            Optional<DebateTopics> topicOpt = debateTopicsRepository.findById(roomDebate.getDebateTopicIdx());

            if (topicOpt.isPresent()) {
                DebateTopics topic = topicOpt.get();
                responseBuilder.debateInfo(RoomDetailResponse.DebateInfo.builder()
                        .topicTitle(topic.getTopicTitle())
                        .positionA(topic.getPositionA())
                        .positionB(topic.getPositionB())
                        .hostPosition(roomDebate.getHostPosition())
                        .build());
            }
        }
    }

    private void addDatingInfo(RoomDetailResponse.RoomDetailResponseBuilder responseBuilder, Long roomIdx) {
        // RoomMeeting 정보 조회
        Optional<RoomMeeting> roomMeetingOpt = roomMeetingRepository.findByCommunityRoomIdx(roomIdx);

        String meetingTheme = null;
        if (roomMeetingOpt.isPresent()) {
            RoomMeeting roomMeeting = roomMeetingOpt.get();

            // MeetingTheme 조회 (Long meetingThemeIdx 사용)
            Optional<MeetingTheme> themeOpt = meetingThemeRepository.findById(roomMeeting.getMeetingThemeIdx());
            if (themeOpt.isPresent()) {
                meetingTheme = themeOpt.get().getThemeName();
            }
        }

        // Redis에서 캐릭터 프로필 조회
        Map<String, CharacterProfile> characterProfiles =
                redisCharacterProfileService.getAllCharacterProfilesInRoom(roomIdx);

        responseBuilder.datingInfo(RoomDetailResponse.DatingInfo.builder()
                .meetingTheme(meetingTheme)
                .characterProfiles(characterProfiles)
                .build());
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
