package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 뒷담방 생성 전략 구현체
 * 가장 단순한 로직 - 추가 정보 없이 기본 룸만 생성
 */
@Component
@Slf4j
public class GossipRoomCreationStrategy implements RoomCreationStrategy{

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisRoomStatusService redisRoomStatusService;

    public GossipRoomCreationStrategy(CommunityRoomRepository communityRoomRepository,
                                      RedisRoomStatusService redisRoomStatusService){
        this.communityRoomRepository = communityRoomRepository;
        this.redisRoomStatusService = redisRoomStatusService;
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

        // 3. 응답 생성
        return CreateRoomResponse.builder()
                .roomIdx(savedRoom.getIdx())
                .roomType("GOSSIP")
                .message("뒷담방이 성공적으로 생성되었습니다.")
                .build();
    }

    @Override
    public Integer getSupportedType() {
        return 3;  // 뒷담방
    }




}
