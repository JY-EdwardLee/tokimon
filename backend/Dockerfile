# 1. 빌드 스테이지
FROM gradle:8.7-jdk17 AS build
WORKDIR /src
COPY backend/ ./        # backend 소스 전체 복사
RUN gradle clean bootJar -x test

# 2. 런타임 스테이지
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/build/libs/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
