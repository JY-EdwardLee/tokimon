package com.example.chatbotpet.backend.global.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http,
                                           com.example.chatbotpet.backend.global.security.JwtTokenProvider jwtTokenProvider // ✅ 주입
    ) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/login","/api/auth/signup","/api/auth/logout","/api/auth/refresh","/api/auth/check-nickname","/api/auth/check-username").permitAll()
                        .requestMatchers("/api/auth/me"
                                ,"/api/monsters", "/api/monsters/**").authenticated()
                        .requestMatchers("/api/community/**").permitAll()  // 커뮤니티 관련
                        .requestMatchers("/api/friends/**").permitAll()  // 친구 관련
                        .requestMatchers(
                                "/ws",
                                "/ws/**/",
                                //swagger
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/actuator/health"
                        ).permitAll()


                        .anyRequest().authenticated()
                )
                .addFilterBefore(
                        new com.example.chatbotpet.backend.global.security.JwtAuthenticationFilter(jwtTokenProvider),
                        org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }
}

