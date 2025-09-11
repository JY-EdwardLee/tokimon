package com.example.chatbotpet.backend.domain.user.service;

import com.example.chatbotpet.backend.domain.user.dto.SignupRequest;
import com.example.chatbotpet.backend.domain.user.dto.SignupResponse;
import com.example.chatbotpet.backend.domain.user.dto.MeResponse;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import com.example.chatbotpet.backend.domain.user.dto.TokenPair;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;


import java.net.URL;
import java.time.Duration;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsersRepository usersRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;
    private final JwtTokenProvider jwtTokenProvider;

    private static final Duration AVATAR_TTL = Duration.ofDays(7); // 프리사인드 URL TTL

    @Transactional
    public SignupResponse signup(SignupRequest req, MultipartFile image) {
        // 1) 중복 검사
        if (usersRepository.existsByUsername(req.username())) {
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }
        if (usersRepository.existsByNickname(req.nickname())) {
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        // 2) 유저 생성 & 저장 (imageUrl은 일단 null -> S3 업로드 후 key 세팅)
        Users user = Users.builder()
                .username(req.username())
                .password(passwordEncoder.encode(req.password()))
                .nickname(req.nickname())
                .birth(req.birth())
                .gender(req.gender())
                .imageUrl(null) // DB에는 S3 key를 저장할 예정
                .build();
        usersRepository.save(user); // id 확보 목적

        // 3) 프로필 이미지 업로드 (선택)
        if (image != null && !image.isEmpty()) {
            String s3Key = fileStorageService.uploadUserAvatar(user.getId(), image);
            // DB에는 **S3 Key** 저장 (URL 아님!)
            user.changeImageUrl(s3Key);

            usersRepository.save(user);
        }

        // 4) JWT 발급
        String accessToken = jwtTokenProvider.generateAccessToken(user.getId(), user.getUsername());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), user.getUsername());
        LocalDateTime accessExp = jwtTokenProvider.getAccessTokenExpiry(accessToken);
        LocalDateTime refreshExp = jwtTokenProvider.getRefreshTokenExpiry(refreshToken);

        // 5) 응답용 프리사인드 URL (조회용)
        String presignedUrl = null;
        if (user.getImageUrl() != null) {
            URL url = fileStorageService.presignedGetUrl(user.getImageUrl(), AVATAR_TTL);
            presignedUrl = url.toString();
        }

        // 6) 응답 DTO
        return SignupResponse.of(
                user.getId(),
                user.getUsername(),
                user.getNickname(),
                presignedUrl,
                user.getCreatedAt(),   // Auditing 사용 중
                accessToken,
                refreshToken,
                accessExp,
                refreshExp
        );
    }
    @Transactional(readOnly = true)
    public SignupResponse login(String username, String password) {
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 아이디입니다."));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new IllegalArgumentException("비밀번호가 일치하지 않습니다.");
        }

        String accessToken = jwtTokenProvider.generateAccessToken(user.getId(), user.getUsername());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), user.getUsername());
        LocalDateTime accessExp = jwtTokenProvider.getAccessTokenExpiry(accessToken);
        LocalDateTime refreshExp = jwtTokenProvider.getRefreshTokenExpiry(refreshToken);

        String presignedUrl = null;
        if (user.getImageUrl() != null) {
            presignedUrl = fileStorageService.presignedGetUrl(user.getImageUrl(), AVATAR_TTL).toString();
        }

        return SignupResponse.of(
                user.getId(),
                user.getUsername(),
                user.getNickname(),
                presignedUrl,
                user.getCreatedAt(),
                accessToken,
                refreshToken,
                accessExp,
                refreshExp
        );
    }

    @Transactional(readOnly = true)
    public TokenPair rotateRefresh(String refreshToken) {
        // 1) 유효성 검증
        if (!jwtTokenProvider.validateRefreshToken(refreshToken)) {
            throw new IllegalArgumentException("유효하지 않은 리프레시 토큰입니다.");
        }

        // 2) 클레임 파싱
        Long userId = jwtTokenProvider.getUserId(refreshToken);
        String username = jwtTokenProvider.getUsername(refreshToken);

        // 3) 새 토큰 발급 (회전)
        String newAT = jwtTokenProvider.generateAccessToken(userId, username);
        String newRT = jwtTokenProvider.generateRefreshToken(userId, username);

        // 4) 만료시각 계산
        LocalDateTime newATExp = jwtTokenProvider.getAccessTokenExpiry(newAT);
        LocalDateTime newRTExp = jwtTokenProvider.getRefreshTokenExpiry(newRT);


        return TokenPair.of(newAT, newATExp, newRT, newRTExp);
    }


    @Transactional
    public void invalidateRefresh(String refreshToken) {
        // 무상태 운영이면 일단 no-op
        // refreshTokenStore.delete(refreshToken);
    }

    @Transactional
    public void invalidateAllForCurrentUser() {
        // @AuthenticationPrincipal을 Service에서 주입받는 구조라면 현재 유저 기준 삭제
        // refreshTokenStore.deleteAllByUserId(currentUserId);
    }

    @Transactional(readOnly = true)
    public MeResponse getMe(String username) {
        Users u = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        String presignedUrl = null;
        if (u.getImageUrl() != null) {
            presignedUrl = fileStorageService
                    .presignedGetUrl(u.getImageUrl(), AVATAR_TTL)
                    .toString();
        }

        return MeResponse.of(u, presignedUrl);
    }
}
