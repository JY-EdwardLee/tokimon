package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomCreationStrategy;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomCreationStrategyFactory;
import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/*
방 생성 서비스 - 전략 패턴의 context역할
타입에 따라 적절한 전략 선택후 실행 위임
 */
@Service
@Slf4j
public class RoomCreationService {

    private final RoomCreationStrategyFactory strategyFactory;
    private final GlobalWebSocketService globalWebSocketService; // 추가
    private final RedisRoomStatusService redisRoomStatusService; // 추가

    public RoomCreationService(RoomCreationStrategyFactory strategyFactory,
                               GlobalWebSocketService globalWebSocketService,
                               RedisRoomStatusService redisRoomStatusService) {
        this.strategyFactory = strategyFactory;
        this.globalWebSocketService = globalWebSocketService; 
        this.redisRoomStatusService = redisRoomStatusService;
    }

    /**
     * 커뮤니티 타입별 방 생성 처리 + 실시간 알림
     * @param request - 방 생성 요청 정보
     * @return 생성 결과
     */
    public CreateRoomResponse createRoom(Long userId, CreateRoomRequest request) {

        log.info("방 생성 요청 - 타입: {}, 제목: {}, 사용자 ID: {}",
                request.getCommunityType(), request.getRoomTitle(), userId);

        // 1. 커뮤니티 타입에 맞는 전략 조회
        RoomCreationStrategy strategy = strategyFactory.getStrategy(request.getCommunityType());

        // 2. 선택된 전략으로 방 생성 실행
        CreateRoomResponse response = strategy.createRoom(request, request.getAdditionalInfo(), userId);

        // 3. Redis에 방 상태 등록
        redisRoomStatusService.registerNewRoom(response.getRoomIdx());

        // 4. 실시간 알림: 새 방 생성 브로드캐스트 (방 목록 페이지용)
        RoomStatusMessage newRoomMessage = RoomStatusMessage.roomCreated(
                response.getRoomIdx(), userId, response.getRoomTitle()
        );

        globalWebSocketService.broadcastGlobalAnnouncement(newRoomMessage);
        log.info("방 생성 완료 - 방 ID: {}, 생성자 ID: {}", response.getRoomIdx(), userId);
        return response;
    }

}
