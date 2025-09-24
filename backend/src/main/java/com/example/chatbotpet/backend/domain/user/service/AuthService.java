package com.example.chatbotpet.backend.domain.user.service;

import com.example.chatbotpet.backend.domain.user.dto.*;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j; // ✅ 추가
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.net.URL;
import java.time.Duration;
import java.time.LocalDateTime;

@Slf4j // ✅ 추가
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsersRepository usersRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;
    private final JwtTokenProvider jwtTokenProvider;

    private static final Duration AVATAR_TTL = Duration.ofDays(7); // 프리사인드 URL TTL
    private static final long MAX_IMAGE_BYTES = 10L * 1024 * 1024; // 10MB

    @Transactional
    public SignupResponse signup(SignupRequest req, MultipartFile image) {
        long t0 = System.currentTimeMillis();
        log.info("[회원가입] 시작 username={}, nickname={}, 이미지여부={}", req.username(), req.nickname(), image != null && !image.isEmpty());

        // 1) 중복 검사
        if (usersRepository.existsByUsername(req.username())) {
            log.warn("[회원가입] 아이디 중복 username={}", req.username());
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }
        if (usersRepository.existsByNickname(req.nickname())) {
            log.warn("[회원가입] 닉네임 중복 nickname={}", req.nickname());
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        // 2) 유저 생성 & 저장
        Users user = Users.builder()
                .username(req.username())
                .password(passwordEncoder.encode(req.password())) // 비밀번호 원문 로그 금지
                .nickname(req.nickname())
                .birth(req.birth())
                .gender(req.gender())
                .imageUrl(null) // DB에는 S3 key 저장 예정
                .build();
        usersRepository.save(user);
        log.debug("[회원가입] 사용자 저장 완료 userId={}", user.getId());

        // 3) 프로필 이미지 업로드 (선택)
        if (image != null && !image.isEmpty()) {
            String s3Key = fileStorageService.uploadUserAvatar(user.getId(), image);
            user.changeImageUrl(s3Key);
            usersRepository.save(user);
            log.info("[회원가입] 아바타 업로드 완료 userId={}, s3Key={}", user.getId(), s3Key);
        }

        // 4) JWT 발급
        String accessToken = jwtTokenProvider.generateAccessToken(user.getId(), user.getUsername());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), user.getUsername());
        LocalDateTime accessExp = jwtTokenProvider.getAccessTokenExpiry(accessToken);
        LocalDateTime refreshExp = jwtTokenProvider.getRefreshTokenExpiry(refreshToken);
        log.info("[회원가입] 토큰 발급 userId={} AT만료={} RT만료={} (원문 미로그)", user.getId(), accessExp, refreshExp);

        // 5) 응답용 프리사인드 URL
        String presignedUrl = null;
        if (user.getImageUrl() != null) {
            URL url = fileStorageService.presignedGetUrl(user.getImageUrl(), AVATAR_TTL);
            presignedUrl = url.toString();
        }

        long took = System.currentTimeMillis() - t0;
        log.info("[회원가입] 성공 userId={} 처리시간(ms)={}", user.getId(), took);

        // 6) 응답 DTO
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
    public SignupResponse login(String username, String password) {
        long t0 = System.currentTimeMillis();
        log.info("[로그인] 시작 username={}", username);

        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> {
                    log.warn("[로그인] 사용자 없음 username={}", username);
                    return new IllegalArgumentException("존재하지 않는 아이디입니다.");
                });

        if (!passwordEncoder.matches(password, user.getPassword())) {
            log.warn("[로그인] 비밀번호 불일치 userId={}", user.getId());
            throw new IllegalArgumentException("비밀번호가 일치하지 않습니다.");
        }

        String accessToken = jwtTokenProvider.generateAccessToken(user.getId(), user.getUsername());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), user.getUsername());
        LocalDateTime accessExp = jwtTokenProvider.getAccessTokenExpiry(accessToken);
        LocalDateTime refreshExp = jwtTokenProvider.getRefreshTokenExpiry(refreshToken);
        log.info("[로그인] 토큰 발급 userId={} AT만료={} RT만료={} (원문 미로그)", user.getId(), accessExp, refreshExp);

        String presignedUrl = null;
        if (user.getImageUrl() != null) {
            presignedUrl = fileStorageService.presignedGetUrl(user.getImageUrl(), AVATAR_TTL).toString();
        }

        long took = System.currentTimeMillis() - t0;
        log.info("[로그인] 성공 userId={} 처리시간(ms)={}", user.getId(), took);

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
//        log.info("[리프레시회전] 시작 rtLen={}", refreshToken != null ? refreshToken.length() : 0);

        // 1) 유효성 검증
        if (!jwtTokenProvider.validateRefreshToken(refreshToken)) {
//            log.warn("[리프레시회전] 유효하지 않은 리프레시 토큰");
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

//        log.info("[리프레시회전] 성공 userId={} AT만료={} RT만료={}", userId, newATExp, newRTExp);
        return TokenPair.of(newAT, newATExp, newRT, newRTExp);
    }

    @Transactional
    public void invalidateRefresh(String refreshToken) {
        log.info("[리프레시무효화] 시작");
        // 무상태 운영이면 일단 no-op (필요 시 블랙리스트 추가)
        log.info("[리프레시무효화] 완료");
    }

    @Transactional
    public void invalidateAllForCurrentUser() {
        log.info("[전체리프레시무효화] 시작");
        // 현재 유저 기준 전체 무효화 로직 (무상태면 생략)
        log.info("[전체리프레시무효화] 완료");
    }

   @Transactional(readOnly = true)
   public MeResponse getMe(String username) {
       log.debug("[내정보] 조회 시작 username={}", username);
       Users u = usersRepository.findByUsername(username)
               .orElseThrow(() -> {
                   log.warn("[내정보] 사용자 없음 username={}", username);
                   return new IllegalArgumentException("존재하지 않는 사용자입니다.");
               });

       String presignedUrl = null;
       if (u.getImageUrl() != null) {
           presignedUrl = fileStorageService
                   .presignedGetUrl(u.getImageUrl(), AVATAR_TTL)
                   .toString();
       }
       log.debug("[내정보] 조회 성공 userId={}", u.getId());
       return MeResponse.of(u, presignedUrl);
   }

   // 아이디 중복 확인
   public boolean isUsernameAvailable(String username){
        return !usersRepository.existsByUsername(username);
   }

   // 닉네임 중복 확인
   public boolean isNicknameAvailable(String nickname){
        return !usersRepository.existsByNickname(nickname);
   }

   @Transactional
   public UpdateMeResponse updateMe(String username, String nickname, MultipartFile image){
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        // 닉네임 변경
        if (nickname != null){
            String normalized = nickname.trim();
            validateNickname(normalized, user.getId());
            user.changeNickname(normalized);
        }

        // 이미지 변경
       if (image != null && !image.isEmpty()) {
           String newKey = fileStorageService.uploadUserAvatar(user.getId(), image);
           user.changeImageUrl(newKey);
       }

       // 저장
       usersRepository.save(user);

       // 4) 응답: presigned URL 발급
       String presignedUrl = null;
       if (user.getImageUrl() != null && !user.getImageUrl().isBlank()) {
           presignedUrl = fileStorageService
                   .presignedGetUrl(user.getImageUrl(),AVATAR_TTL)
                   .toString();
       }

       return UpdateMeResponse.builder()
               .nickname(user.getNickname())
               .imageUrl(presignedUrl)
               .build();
   }


    private void validateNickname(String nickname, Long selfId) {
        if (nickname.length() < 2 || nickname.length() > 20) {
            throw new IllegalArgumentException("닉네임은 2~20자");
        }
        boolean exists = usersRepository.existsByNicknameAndIdNot(nickname, selfId);
        if (exists) throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
    }




}
