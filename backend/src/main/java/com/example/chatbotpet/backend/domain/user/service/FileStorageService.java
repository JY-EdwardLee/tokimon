package com.example.chatbotpet.backend.domain.user.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest; // ← 이 패키지!
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.ServerSideEncryption;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.net.URL;
import java.time.Duration;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FileStorageService {

    private final S3Client s3;
    private final S3Presigner presigner;

    @Value("${app.aws.s3.bucket}") private String bucket;
    @Value("${app.aws.s3.key-prefix}") private String keyPrefix;

    /** avatar 업로드: 저장된 S3 Key 반환 (DB image_url에 저장할 값) */
    public String uploadUserAvatar(long userId, MultipartFile file) {
        validateImage(file);
        String ext = getExt(file.getOriginalFilename());
        String key = "%s/users/%d/avatar/%s.%s"
                .formatted(clean(keyPrefix), userId, UUID.randomUUID(), ext);

        PutObjectRequest put = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(file.getContentType() != null ? file.getContentType() : MediaType.APPLICATION_OCTET_STREAM_VALUE)
                .cacheControl("public, max-age=604800, immutable") // 7일 캐싱
                .serverSideEncryption(ServerSideEncryption.AES256)
                .build();

        try {
            s3.putObject(put, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            return key;
        } catch (Exception e) {
            throw new RuntimeException("S3 업로드 실패: " + e.getMessage(), e);
        }
    }

    /** 프리사인드 GET URL 발급 */
    public URL presignedGetUrl(String key, Duration ttl) {
        GetObjectRequest get = GetObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .build();

        GetObjectPresignRequest presign = GetObjectPresignRequest.builder()
                .signatureDuration(ttl)
                .getObjectRequest(get)
                .build();

        return presigner.presignGetObject(presign).url();
    }

    // --- helpers ---
    private void validateImage(MultipartFile f) {
        if (f == null || f.isEmpty()) throw new IllegalArgumentException("빈 파일입니다.");
        if (f.getSize() > 10 * 1024 * 1024) throw new IllegalArgumentException("최대 10MB까지 허용합니다.");
        String name = f.getOriginalFilename() == null ? "" : f.getOriginalFilename();
        String ext = getExt(name);
        if (!ext.matches("(?i)jpg|jpeg|png|gif|webp")) {
            throw new IllegalArgumentException("이미지 확장자만 허용합니다. (jpg/jpeg/png/gif/webp)");
        }
    }

    private String getExt(String name) {
        int i = name.lastIndexOf('.');
        return (i > -1 ? name.substring(i + 1) : "bin").toLowerCase();
    }

    private String clean(String p) {
        if (p == null) return "";
        return p.replaceAll("^/+", "").replaceAll("/+$", "");
    }
}
