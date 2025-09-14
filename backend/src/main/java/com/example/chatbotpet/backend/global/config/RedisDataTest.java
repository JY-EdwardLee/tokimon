package com.example.chatbotpet.backend.global.config;

import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.context.annotation.Profile;

@Component
@Slf4j
//@Profile("!local")
public class RedisDataTest implements CommandLineRunner {

    private final RedisCharacterProfileService redisService;

    public RedisDataTest(RedisCharacterProfileService redisService) {
        this.redisService = redisService;
    }

    @Override
    public void run(String... args) throws Exception {
        String key = "room:7:host:character";
        CharacterProfile profile = redisService.getCharacterProfile(key);

        if (profile != null) {
            log.info("✅ Redis 데이터 정상 조회:");
            log.info("취미: {}", profile.getHobby());
            log.info("가치관: {}", profile.getValues());
            log.info("직업: {}", profile.getJob());
        }
    }
}