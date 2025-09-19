//package com.example.chatbotpet.backend.domain.community.service;
//
//import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
//import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
//import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
//import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
//import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategy;
//import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategyFactory;
//import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.stereotype.Service;
//
//// 방 정보 수정 service
//@Service
//public class CommunityRoomUpdateService {
//
//
//    private final CommunityRoomRepository communityRoomRepository;
//    private final RoomUpdateStrategyFactory strategyFactory;
//    private final GlobalWebSocketService globalWebSocketService; // 추가
//
//    public CommunityRoomUpdateService(CommunityRoomRepository communityRoomRepository,
//                                      RoomUpdateStrategyFactory strategyFactory,
//                                      GlobalWebSocketService globalWebSocketService) {
//        this.communityRoomRepository = communityRoomRepository;
//        this.strategyFactory = strategyFactory;
//        this.globalWebSocketService = globalWebSocketService; // 생성자 주입
//    }
//
//
//    /**
//     * 방 정보 수정 + 실시간 알림
//     * userId 파라미터 추가
//     */
//    public void updateRoom(Long roomId, Long userId, RoomUpdateRequest request) {
//
//        // 1. 권한 검증
//        CommunityRoom room = communityRoomRepository.findById(roomId)
//                .orElseThrow(() -> new IllegalArgumentException("방 없음"));
//
//        if (!room.getUsersIdx().equals(userId)) {
//            throw new IllegalArgumentException("방장만 방 설정을 수정할 수 있습니다.");
//        }
//
//        // 2. 전략 패턴으로 수정 처리
//        int communityType = room.getCommunityType();
//
//        RoomUpdateStrategy strategy = strategyFactory.getStrategy(communityType);
//        if (strategy == null) {
//            throw new IllegalStateException("해당 커뮤니티 타입의 전략을 찾을 수 없습니다: " + communityType);
//        }
//        strategy.updateRoom(roomId, userId, request);
//
//        // 3. 실시간 알림: 방 정보 변경
//        RoomStatusMessage updateMessage = RoomStatusMessage.roomUpdated(
//                roomId, userId, request
//        );
//        globalWebSocketService.broadcastToRoom(roomId, updateMessage);
//
//    }
//}
