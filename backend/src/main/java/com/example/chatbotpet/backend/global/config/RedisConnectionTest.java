package com.example.chatbotpet.backend.global.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Component;
/**
 * Redis 연결 테스트 - 애플리케이션 시작 시 자동 실행
 */
@Component
@Slf4j
//@Profile("!local")
public class RedisConnectionTest implements CommandLineRunner {

    private final RedisTemplate<String, Object> redisTemplate;

    @Value("${spring.redis.host}")
    private String redisHost;

    @Value("${spring.redis.port}")
    private int redisPort;

    public RedisConnectionTest(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        try {
            log.info("🔧 Redis 연결 설정 - 호스트: {}:{}", redisHost, redisPort);

            // Redis 연결 테스트
            redisTemplate.opsForValue().set("test:connection:ec2", "success");
            String result = (String) redisTemplate.opsForValue().get("test:connection:ec2");

            if ("success".equals(result)) {
                log.info("✅ EC2 Redis 연결 성공! - {}:{}", redisHost, redisPort);
            } else {
                log.error("❌ Redis 연결 실패 - 값이 일치하지 않음");
            }

            // 테스트 키 삭제
            redisTemplate.delete("test:connection:ec2");

        } catch (Exception e) {
            log.error("❌ EC2 Redis 연결 실패 - {}:{}", redisHost, redisPort, e);
        }
    }
}
