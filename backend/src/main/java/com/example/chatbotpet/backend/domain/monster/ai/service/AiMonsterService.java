package com.example.chatbotpet.backend.domain.monster.ai.service;

import com.example.chatbotpet.backend.domain.chat.ai.dto.AiCreateSessionResponse;
import com.example.chatbotpet.backend.domain.monster.ai.dto.AiMonsterUpdateResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiMonsterService {

    @Qualifier("aiWebClient")
    private final WebClient aiWebClient;

    public void monsterInfoUpdate(long userId, long monsterId, String monsterName, int speechStyle) {
         AiMonsterUpdateResponse res = aiWebClient.put()
                .uri(b -> b.path("/monster/pairs/")
                        .queryParam("external_monster_id", monsterId)
                        .queryParam("external_user_id", userId)
                        .queryParam("monster_name", monsterName)
                        .queryParam("speech_style", speechStyle)
                        .build())
                .retrieve()
                .bodyToMono(AiMonsterUpdateResponse.class)
                .block(); // 세션 생성은 동기적으로 받아야 안정적
    }

}

