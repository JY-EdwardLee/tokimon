package com.example.chatbotpet.backend.domain.game.controller;
import com.example.chatbotpet.backend.domain.game.service.GameDispatcherService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.*;
// 테스트용
@RestController
@RequestMapping("/api/v1/game")
@RequiredArgsConstructor
@Slf4j
public class GameDispatcherController {

    private final GameDispatcherService gameDispatcherService;
    
    /*
    게임 강제 시작(테스트용)
     */
    @PostMapping("/rooms/{roomId}/start")
    public String startGame(@PathVariable Long roomId, @RequestParam Long hostUserId) {
        log.info("🎮 게임 강제 시작 API 호출 - 방: {}, 호스트: {}", roomId, hostUserId);

        // 실제로는 커뮤니티에서 호출하지만 테스트용으로 직접 호출 가능
        gameDispatcherService.dispatchGameStart(roomId, 1, hostUserId); // 1 = 토론

        return "게임 시작 처리됨";
    }

}
