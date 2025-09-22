package com.example.chatbotpet.backend.domain.game.service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 게임 시작 시 타입별로 적절한 게임 서비스로 분배하는 디스패처
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GameDispatcherService {

    private final DebateGameService debateGameService;
    private final DatingGameService datingGameService;

    /*
    커뮤니티에서 호출되는 게임 시작 진입점
    @param roomId : 방 ID
    @param gameType 게임타임(1: 토론, 2: 소개팅, 3: 뒷담)
      @param hostUserId 방장 사용자 ID
     */
    public void dispatchGameStart(Long roomId, Integer gameType, Long hostUserId){
        log.info("🎮 게임 시작 디스패치 - 방 ID: {}, 타입: {}, 방장: {}", roomId, gameType, hostUserId);

        switch (gameType) {
            case 1 -> {
                log.info("🗣️ 토론 게임 시작");
                debateGameService.startDebateGame(roomId);
            }
            case 2 -> {
                log.info("💕 소개팅 게임 시작");
//                datingGameService.startDatingGame(roomId);
            }
            case 3 -> {
                log.warn("💬 뒷담 게임은 아직 구현되지 않음");
                // gossipGameService.startGossipGame(roomId);
            }
            default -> {
                log.error("❌ 알 수 없는 게임 타입: {}", gameType);
                throw new IllegalArgumentException("지원하지 않는 게임 타입입니다: " + gameType);
            }
        }
    }
}
