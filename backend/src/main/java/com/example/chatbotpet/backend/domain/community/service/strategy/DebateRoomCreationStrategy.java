package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.DebateRoomDetailsRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.DebateTopics;
import com.example.chatbotpet.backend.domain.community.entity.RoomDebate;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.DebateTopicsRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomDebateRepository;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.example.chatbotpet.backend.domain.user.service.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/*
토론방 생성 전략 구현체
토론방 특화 데이터 처리(토론 주제, 방식, 호스트 입장)등
 */
@Component
@Slf4j
@AllArgsConstructor
public class DebateRoomCreationStrategy implements RoomCreationStrategy {

    private final CommunityRoomRepository communityRoomRepository;
    private final RoomDebateRepository roomDebateRepository;
    private final DebateTopicsRepository debateTopicsRepository;
    private final ObjectMapper objectMapper;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisGameSessionService redisGameSessionService;
    private final UserService userService;
    private final UserMonstersRepository userMonstersRepository;
//    public DebateRoomCreationStrategy(CommunityRoomRepository communityRoomRepository,
//                                      RoomDebateRepository roomDebateRepository,
//                                      DebateTopicsRepository debateTopicsRepository,
//                                      ObjectMapper objectMapper,
//                                      RedisRoomStatusService redisRoomStatusService,
//                                      RedisGameSessionService redisGameSessionService) {
//
//        this.communityRoomRepository = communityRoomRepository;
//        this.roomDebateRepository = roomDebateRepository;
//        this.debateTopicsRepository = debateTopicsRepository;
//        this.objectMapper = objectMapper;
//        this.redisRoomStatusService = redisRoomStatusService;
//        this.redisGameSessionService = redisGameSessionService;
//    }

    @Override
    @Transactional
    public CreateRoomResponse createRoom(CreateRoomRequest request, Object additionalInfo, Long userId) {

        log.info("토론방 생성 시작 - 방제: {}, 사용자 ID: {}", request.getRoomTitle(),userId);

        // 1. Object → DebateRoomDetailsRequest 변환
        DebateRoomDetailsRequest details = convertToDebateDetails(additionalInfo);

        // 2. 추가 정보 유효성 검증
        validateDebateDetails(details);

        // 3. 기본 커뮤니티 룸 생성 및 저장
        CommunityRoom communityRoom = CommunityRoom.builder()
                .usersIdx(userId)
                .hostMonstersIdx(request.getHostMonstersIdx())
                .communityType(1) // 토론방
                .roomTitle(request.getRoomTitle())
                .password(request.getPassword())
                .isPrivate(request.getIsPrivate())
                .roomDetail(request.getRoomDetail())
                .isActive(true)
                .build();

        CommunityRoom savedRoom = communityRoomRepository.save(communityRoom);

        // + Redis에 새 방을 WAITING 상태로 등록
//        redisRoomStatusService.registerNewRoom(savedRoom.getIdx());
//        log.info("토론방 ID {} - Redis WAITING 상태 등록 완료", savedRoom.getIdx());

        // 토론 주제 결정
        Long topicIdx = determineTopicIdx(details);
        // 🔥 토론 주제 정보 조회
        DebateTopics debateTopic = debateTopicsRepository.findById(topicIdx)
                .orElseThrow(() -> new IllegalArgumentException("토론 주제를 찾을 수 없습니다."));

        // 4. 토론방 세부 정보 생성 및 저장
        RoomDebate roomDebate = RoomDebate.builder()
                .communityRoomIdx(savedRoom.getIdx())
                .debateTopicIdx(topicIdx) // 주제 결정 로직
                .debateMode(details.getDebateMode())
                .topicSelectionType(details.getTopicSelectionType())
                .hostPosition(details.getHostPosition())
                .currentTurn(0)
                .maxTurns(10)
                .gameStatus("WAITING")
                .build();

        RoomDebate savedDebate = roomDebateRepository.save(roomDebate);

        UserMonsters hostMonster = userMonstersRepository.findById(savedRoom.getHostMonstersIdx())
                .orElseThrow(() -> new IllegalArgumentException("호스트 몬스터를 찾을 수 없습니다."));

        // 사용자 닉네임 조회
        String hostNickname = userService.getNickname(userId);

        log.info("토론방 생성 완료 - 방 ID: {}, 토론방 ID: {}",
                savedRoom.getIdx(), savedDebate.getIdx());

        // 4-1. 방장 유저 정보를 참가자로 Redis 등록 및 준비 상태 true로 설정
        Map<String, Object> hostParticipantData = new HashMap<>();
        hostParticipantData.put("userId", userId);
        hostParticipantData.put("monsterId", savedRoom.getHostMonstersIdx());
        hostParticipantData.put("monsterName", hostMonster.getMonsterName());    // 🔥 추가
        hostParticipantData.put("userNickname", hostNickname);
        hostParticipantData.put("joinedAt", LocalDateTime.now().toString());


        redisGameSessionService.addParticipant(savedRoom.getIdx(), userId, hostParticipantData);
        redisGameSessionService.setReady(savedRoom.getIdx(), userId, true);

        log.info("방장 참가자 등록 및 준비 상태 초기화 완료 - 방 ID: {}, 방장 사용자 ID: {}", savedRoom.getIdx(), userId);


        // 5. 생성 결과 반환
        return CreateRoomResponse.builder()
                .roomIdx(savedRoom.getIdx())
                .roomType("DEBATE")
                .roomTitle(savedRoom.getRoomTitle())
                .debateRoomIdx(savedDebate.getIdx())
                .message("토론방이 성공적으로 생성되었습니다.")
                .topicTitle(debateTopic.getTopicTitle())
                .positionA(debateTopic.getPositionA())
                .positionB(debateTopic.getPositionB())
                .hostPosition(details.getHostPosition())
                .build();
    }

    @Override
    public Integer getSupportedType() {
        return 1; // 토론방
    }

    /**
     * Object를 DebateRoomDetailsRequest로 변환
     */
    private DebateRoomDetailsRequest convertToDebateDetails(Object additionalInfo) {
        if (additionalInfo == null) {
            throw new IllegalArgumentException("토론방 생성에는 추가 정보가 필요합니다.");
        }

        try {
            return objectMapper.convertValue(additionalInfo, DebateRoomDetailsRequest.class);
        } catch (Exception e) {
            log.error("토론방 추가 정보 변환 실패", e);
            throw new IllegalArgumentException("토론방 추가 정보 형식이 올바르지 않습니다.", e);
        }
    }

    /**
     * 토론방 추가 정보 유효성 검증
     */
    private void validateDebateDetails(DebateRoomDetailsRequest details) {
        // 직접 선택 모드에서는 토론 주제가 필수
        if ("DIRECT".equals(details.getTopicSelectionType())) {
            if (details.getDebateTopicIdx() == null) {
                throw new IllegalArgumentException("직접 선택 모드에서는 토론 주제가 필수입니다.");
            }

            // 토론 주제가 실제로 존재하는지 확인
            if (!debateTopicsRepository.existsById(details.getDebateTopicIdx())) {
                throw new IllegalArgumentException("존재하지 않는 토론 주제입니다.");
            }
        }

        // 호스트 입장 검증
        if (!"A".equals(details.getHostPosition()) && !"B".equals(details.getHostPosition())) {
            throw new IllegalArgumentException("호스트 입장은 A 또는 B만 가능합니다.");
        }
    }

    /**
     * 토론 주제 결정 로직
     * - DIRECT: 사용자가 직접 선택한 주제 사용
     * - RANDOM: 랜덤 주제 선택
     */
    private Long determineTopicIdx(DebateRoomDetailsRequest details) {
        if ("DIRECT".equals(details.getTopicSelectionType())) {
            return details.getDebateTopicIdx();
        } else {
            // 랜덤 주제 선택
            DebateTopics randomTopic = debateTopicsRepository.findRandomTopic();
            if (randomTopic == null) {
                throw new RuntimeException("사용 가능한 토론 주제가 없습니다.");
            }
            log.info("랜덤 토론 주제 선택됨 - ID: {}, 제목: {}",
                    randomTopic.getIdx(), randomTopic.getTopicTitle());
            return randomTopic.getIdx();
        }
    }





}
