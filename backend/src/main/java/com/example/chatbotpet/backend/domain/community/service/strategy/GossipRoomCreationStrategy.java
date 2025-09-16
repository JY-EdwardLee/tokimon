package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/**
 * 뒷담방 생성 전략 구현체
 * 가장 단순한 로직 - 추가 정보 없이 기본 룸만 생성
 */
@Component
@Slf4j
public class GossipRoomCreationStrategy implements RoomCreationStrategy{

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisGameSessionService redisGameSessionService;

    public GossipRoomCreationStrategy(CommunityRoomRepository communityRoomRepository,
                                      RedisRoomStatusService redisRoomStatusService,
                                      RedisGameSessionService redisGameSessionService){

        this.communityRoomRepository = communityRoomRepository;
        this.redisRoomStatusService = redisRoomStatusService;
        this.redisGameSessionService = redisGameSessionService;
    }



    @Override
    @Transactional
    public CreateRoomResponse createRoom(CreateRoomRequest request, Object additionalInfo) {

        log.info("뒷담방 생성 시작 - 방제: {}", request.getRoomTitle());

        // 1. CommunityRoom 엔티티 생성
        CommunityRoom communityRoom = CommunityRoom.builder()
                .usersIdx(1L)  // TODO: 실제 현재 사용자 ID로 변경
                .hostMonstersIdx(request.getHostMonstersIdx())
                .communityType(3)  // 뒷담방
                .roomTitle(request.getRoomTitle())
                .password(request.getPassword())
                .isPrivate(request.getIsPrivate())
                .roomDetail(request.getRoomDetail())
                .isActive(true)
                .build();

        // 2. 데이터베이스에 저장
        CommunityRoom savedRoom = communityRoomRepository.save(communityRoom);

        // + Redis에 새 방을 WAITING 상태로 등록
        redisRoomStatusService.registerNewRoom(savedRoom.getIdx());
        log.info(" 뒷담방 ID {} - Redis WAITING 상태 등록 완료", savedRoom.getIdx());

        log.info("뒷담방 생성 완료 - 방 ID: {}", savedRoom.getIdx());

        // 방장 유저 정보를 참가자로 Redis 등록 및 준비 상태 true로 설정
        Long hostId = savedRoom.getUsersIdx();
        Map<String, Object> hostParticipantData = new HashMap<>();
        hostParticipantData.put("userId", hostId);
        hostParticipantData.put("monsterId", savedRoom.getHostMonstersIdx());
        hostParticipantData.put("joinedAt", LocalDateTime.now().toString());

        redisGameSessionService.addParticipant(savedRoom.getIdx(), hostId, hostParticipantData);
        redisGameSessionService.setReady(savedRoom.getIdx(), hostId, true);

        log.info("방장 참가자 등록 및 준비 상태 초기화 완료 - 방 ID: {}, 방장 사용자 ID: {}", savedRoom.getIdx(), hostId);


        // 3. 응답 생성
        return CreateRoomResponse.builder()
                .roomIdx(savedRoom.getIdx())
                .roomTitle(savedRoom.getRoomTitle())
                .roomType("GOSSIP")
                .message("뒷담방이 성공적으로 생성되었습니다.")
                .build();
    }

    @Override
    public Integer getSupportedType() {
        return 3;  // 뒷담방
    }




}
