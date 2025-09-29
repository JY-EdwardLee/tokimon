### UV를 통한 fastAPI 실행
- pip install uv
- uv run uvicorn app.main:app --reload

### API 문서
- http://localhost:8000/docs

### 데이터셋 내보내기

### 개발 환경에서 docker-compose 실행 명령어
- docker compose -f docker-compose.dev.yml up -d --build

### 운영 환경에서 DB 마이그레이션 예시 (Alembic)

1. Alembic 설치 및 초기화
- pyproject에 alembic 추가되어 있으니, 프로젝트 루트 AI/에서:
    uv run alembic init -t async alembic

2. alembic.ini, env.py 설정 (TODO)
- env.py에서 SQLAlchemy URL을 settings.DATABASE_URL로 읽도록 수정
- target_metadata에 Base.metadata 지정:
    from app.db.base import Base
    target_metadata = Base.metadata

3. 마이그레이션 생성
- uv run alembic revision --autogenerate -m "init schema"
    autogenerate가 app.models의 테이블을 탐지하려면 env.py에서 모델 임포트가 필요할 수 있음
    예: import app.models

4. 적용
- uv run alembic upgrade head

# Docker로 실행
- 

# CI/CD
- gitlab-ci활용

### 1. EC2 서버에 배포 환경 구축하기
1. Docker & Compose 플러그인 설치
    - 1. apt 업데이트
        sudo apt update
    - 2. docker & docker-compose 설치
        sudo apt install docker.io docker-compose-plugin
    - 3. APT 저장소의 GPG 키 추가
        (키 디렉터리 생성)
        sudo install -m 0755 -d /etc/apt/keyrings
        (GPG 키 추가)
        curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
        | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
        (권한 설정)
        sudo chmod a+r /etc/apt/keyrings/docker.gpg
        (sources.list 항목 추가)
        echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
        https://download.docker.com/linux/ubuntu $(. /etc/os-release; echo $VERSION_CODENAME) stable" \
        | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
        (업데이트 & 설치)
        sudo apt update
        sudo apt install -y docker-ce docker-ce-cli containerd.io
        ※ 점검
        저장소 라인 확인 (signed-by 포함되어야 함)
            cat /etc/apt/sources.list.d/docker.list
        서비스/버전 확인
            docker --version
            docker compose version

2. docker-compose.yml 파일 서버에 복사하기
    scp -i /path/to/PEM.pem \ (PEM 파일의 경로)
    /path/to/docker-compose.yml \ (docker-compose.yml 파일의 경로)
    ubuntu@<EC2 IP>:<EC2 경로>:/srv/fastapi/docker-compose.yml \ (서버 경로)
    ※ .env 파일 복사하기
    scp -i /path/to/PEM.pem \ (PEM 파일의 경로)
    /path/to/.env.production \ (.env.production 파일의 경로)
    ubuntu@<EC2 IP>:<EC2 경로>:/srv/fastapi/.env \ (.env 파일의 경로)

3. gitlab-runner 설치하기

4. .gitlab-ci.yml 작성하기
    
    ※build 단계 문제 해결하기기
        - 초기 오타 문제
            docker:25-bind → docker:25-dind
            존재하지 않는 서비스명으로 인한 파이프라인 실패
        - Docker TLS 설정 문제
            문제: DOCKER_HOST: "tcp://docker:2376" (HTTPS 포트)에 HTTP 요청 전송
            해결: DOCKER_HOST: "tcp://docker:2375" + DOCKER_TLS_CERTDIR: "" (TLS 비활성화)
        - GitLab Container Registry 인증 문제
            문제: $CI_REGISTRY 변수가 Docker Hub를 가리켜서 인증 실패
            근본 원인: GitLab 프로젝트에서 Container Registry가 제대로 설정되지 않음
        - 최종 해결책
            Container Registry 로그인 완전 제거: docker login 명령 삭제
            빌드만 수행: Registry push 없이 로컬 Docker 빌드만 실행
            Job 이름 변경: build_and_push → build_test

### 2. AI 모델 서버 업로드
- (수동) 로컬에 있는 모델을 서버에 복사
    $ # 1단계: 홈에 업로드
    scp -i <.pem 키 경로> <모델 파일 경로> ubuntu@<EC2 IP>:~/

    # 2단계: SSH로 접속해서 이동
    ssh -i <.pem 키 경로> ubuntu@<EC2 IP> "sudo mkdir -p /srv/models && sudo mv ~/<모델 파일 이름> /srv/models/<모델 파일 이름> && sudo chown ubuntu:ubuntu /srv/models/<모델 파일 이름>"

### 3. 모델 로드 및 캐싱 전략
- 기존 전략 : @lru_cache(maxsize=n) 방식으로 모델 로드 개수 관리
    - 문제점 : 동일 모델 다중 로드, 로드 상태 확인 불가, 로드 실패 시 캐시 초기화 불가(메모리 누수 및 에러가 캐시되어 재로드 시도 시 계속 에러 발생)
- 개선 전략 : ModelPool 클래스 구현
    - ModelPool 클래스를 통해 모델 로드 개수 관리
    - 모델 로드 상태 확인 및 메타데이터 관리 + 모델 로드 실패 시 캐시 초기화
    - 한계 : 메모리 크기에 대한 정확한 관리가 어려움 (모델 크기로 용량 추측측) 