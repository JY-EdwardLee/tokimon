package com.example.chatbotpet.backend.domain.user.service;

import com.example.chatbotpet.backend.domain.user.dto.SignupRequest;
import com.example.chatbotpet.backend.domain.user.dto.SignupResponse;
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

    private static final Duration AVATAR_TTL = Duration.ofDays(14); // 프리사인드 URL TTL

    @Transactional
    public SignupResponse signup(SignupRequest req, MultipartFile profileImage) {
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
        if (profileImage != null && !profileImage.isEmpty()) {
            String s3Key = fileStorageService.uploadUserAvatar(user.getId(), profileImage);
            // DB에는 **S3 Key** 저장 (URL 아님!)
            setUserImageKey(user, s3Key);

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
        // 1) 유효성 체크
        if (!jwtTokenProvider.validateToken(refreshToken)) {
            throw new IllegalArgumentException("유효하지 않은 리프레시 토큰입니다.");
        }

        // 2) 토큰에서 userId/username 추출 (현재 구현은 subject=username, claim userId)
        Long userId;
        String username;
        try {
            userId = jwtTokenProvider.getUserId(refreshToken);   // 필요 시 JwtTokenProvider에 메서드 추가
            username = jwtTokenProvider.getUsername(refreshToken);
        } catch (Exception e) {
            throw new IllegalArgumentException("토큰 파싱에 실패했습니다.");
        }

        // 3) 사용자 존재 확인(선택) — 보안 강화용
        usersRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자 정보를 찾을 수 없습니다."));

        // 4) 새 AT/RT 발급 (심플 모드: 무상태, 저장 없음)
        String newAT = jwtTokenProvider.generateAccessToken(userId, username);
        String newRT = jwtTokenProvider.generateRefreshToken(userId, username);

        return new TokenPair(newAT, newRT);
    }



    private void setUserImageKey(Users user, String s3Key) {
        // Users는 @Setter가 없으니, setter가 없다면 변경 메서드를 엔티티에 추가해도 됨.
        // 간단히 리플렉션 대신 아래처럼 엔티티에 setter 하나 추가 권장:
        // public void changeImageUrl(String key) { this.imageUrl = key; }
        try {
            var f = Users.class.getDeclaredField("imageUrl");
            f.setAccessible(true);
            f.set(user, s3Key);
        } catch (Exception e) {
            throw new IllegalStateException("이미지 키 저장 실패", e);
        }
    }
}
