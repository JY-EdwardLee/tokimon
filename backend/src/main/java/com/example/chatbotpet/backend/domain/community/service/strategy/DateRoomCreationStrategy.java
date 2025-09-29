package com.example.chatbotpet.backend.domain.community.service.strategy;


import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.DateRoomDetailsRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.MeetingTheme;
import com.example.chatbotpet.backend.domain.community.entity.RoomMeeting;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.MeetingThemeRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomMeetingRepository;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.example.chatbotpet.backend.domain.user.service.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/**
 * 소개팅방 생성 전략 구현체
 * 소개팅방 특화 데이터 처리 (테마 선택 + Redis 캐릭터 정보 저장)
 */
@Component
@Slf4j
@AllArgsConstructor
public class DateRoomCreationStrategy implements RoomCreationStrategy{

    private final CommunityRoomRepository communityRoomRepository;
    private final RoomMeetingRepository roomMeetingRepository;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final ObjectMapper objectMapper;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisGameSessionService redisGameSessionService;
    private final MeetingThemeRepository meetingThemeRepository;
    private final UserMonstersRepository userMonstersRepository;  // 🔥 추가
    private final UserService userService;

//    public DateRoomCreationStrategy(CommunityRoomRepository communityRoomRepository,
//                                    RoomMeetingRepository roomMeetingRepository,
//                                    RedisCharacterProfileService redisCharacterProfileService,
//                                    ObjectMapper objectMapper,
//                                    RedisRoomStatusService redisRoomStatusService,
//                                    RedisGameSessionService redisGameSessionService,
//                                    MeetingThemeRepository meetingThemeRepository
//                                     ) {
//        this.communityRoomRepository = communityRoomRepository;
//        this.roomMeetingRepository = roomMeetingRepository;
//        this.redisCharacterProfileService = redisCharacterProfileService;
//        this.objectMapper = objectMapper;
//        this.redisRoomStatusService = redisRoomStatusService;
//        this.redisGameSessionService = redisGameSessionService;
//        this.meetingThemeRepository = meetingThemeRepository;
//    }

    @Override
    @Transactional
    public CreateRoomResponse createRoom(CreateRoomRequest request, Object additionalInfo, Long userId) {

        log.info("소개팅방 생성 시작 - 방제: {}, 사용자 ID: {}", request.getRoomTitle(), userId);

        // 1. Object → DateRoomDetailsRequest 변환
        DateRoomDetailsRequest details = convertToDateDetails(additionalInfo);

        // 2. 기본 커뮤니티 룸 생성 및 저장
        CommunityRoom communityRoom = CommunityRoom.builder()
                .usersIdx(userId)
                .hostMonstersIdx(request.getHostMonstersIdx())
                .communityType(2) // 소개팅방
                .roomTitle(request.getRoomTitle())
                .password(request.getPassword())
                .isPrivate(request.getIsPrivate())
                .roomDetail(request.getRoomDetail())
                .isActive(true)
                .build();

        CommunityRoom savedRoom = communityRoomRepository.save(communityRoom);

        // + redis 에 새 방을 WAITING 상태로 등록
//        redisRoomStatusService.registerNewRoom(savedRoom.getIdx());
//        log.info("방 ID {} - Redis WAITING 상태 등록 완료", savedRoom.getIdx());

        // 🔥 소개팅 테마 정보 조회
        MeetingTheme meetingTheme = meetingThemeRepository.findById(details.getMeetingThemeIdx())
                .orElseThrow(() -> new IllegalArgumentException("소개팅 테마를 찾을 수 없습니다."));
        // 3. 소개팅방 세부 정보 생성 및 저장
        RoomMeeting roomMeeting = RoomMeeting.builder()
                .communityRoomIdx(savedRoom.getIdx())
                .meetingThemeIdx(details.getMeetingThemeIdx())
                .build();

        RoomMeeting savedMeeting = roomMeetingRepository.save(roomMeeting);

        // 4. 방장의 캐릭터 프로필을 Redis에 저장
        String hostCharacterKey = RedisCharacterProfileService.generateHostCharacterKey(savedRoom.getIdx());
        CharacterProfile hostProfile = CharacterProfile.from(details.getHostCharacterProfile());
        redisCharacterProfileService.saveCharacterProfile(hostCharacterKey, hostProfile);

        log.info("소개팅방 생성 완료 - 방 ID: {}, 소개팅방 ID: {}, Redis 키: {}",
                savedRoom.getIdx(), savedMeeting.getIdx(), hostCharacterKey);

        // 몬스터 정보 조회
        UserMonsters hostMonster = userMonstersRepository.findById(savedRoom.getHostMonstersIdx())
                .orElseThrow(() -> new IllegalArgumentException("호스트 몬스터를 찾을 수 없습니다."));

        // 사용자 닉네임 조회
        String hostNickname = userService.getNickname(userId);


        // 4-1. 방장 유저 정보를 참가자로 Redis 등록 및 준비 상태 true로 설정
//        Long hostId = savedRoom.getUsersIdx();
        Map<String, Object> hostParticipantData = new HashMap<>();
        hostParticipantData.put("userId", userId);
        hostParticipantData.put("monsterId", savedRoom.getHostMonstersIdx());
        hostParticipantData.put("monsterName", hostMonster.getMonsterName());    // 🔥 추가
        hostParticipantData.put("userNickname", hostNickname);
        hostParticipantData.put("joinedAt", LocalDateTime.now().toString());
        hostParticipantData.put("characterProfile", hostProfile);

        redisGameSessionService.addParticipant(savedRoom.getIdx(), userId, hostParticipantData);
        redisGameSessionService.setReady(savedRoom.getIdx(), userId, true);

        log.info("방장 참가자 등록 및 준비 상태 초기화 완료 - 방 ID: {}, 방장 사용자 ID: {}", savedRoom.getIdx(), userId);


        // 5. 생성 결과 반환
        return CreateRoomResponse.builder()
                .roomIdx(savedRoom.getIdx())
                .roomType("DATE")
                .roomTitle(savedRoom.getRoomTitle()) // 추가
                .meetingRoomIdx(savedMeeting.getIdx())
                .meetingTheme(meetingTheme.getThemeName()) // 🔥 추가
                .message("소개팅방이 성공적으로 생성되었습니다.")
                .build();
    }

    @Override
    public Integer getSupportedType() {
        return 2; // 소개팅방
    }

    /**
     * Object를 DateRoomDetailsRequest로 변환
     */
    private DateRoomDetailsRequest convertToDateDetails(Object additionalInfo) {
        if (additionalInfo == null) {
            throw new IllegalArgumentException("소개팅방 생성에는 추가 정보가 필요합니다.");
        }

        try {
            return objectMapper.convertValue(additionalInfo, DateRoomDetailsRequest.class);
        } catch (Exception e) {
            log.error("소개팅방 추가 정보 변환 실패", e);
            throw new IllegalArgumentException("소개팅방 추가 정보 형식이 올바르지 않습니다.", e);
        }
    }
}
