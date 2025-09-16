### UV를 통한 fastAPI 실행
- pip install uv
- uv run uvicorn app.main:app --reload

### API 문서
- http://localhost:8000/docs

### 데이터셋 내보내기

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

2. postgreSQL 설치
    - 1. apt 업데이트
        sudo apt update
    - 2. PostgreSQL 공식 APT 저장소 추가
        (GPG 키 가져오기)
        wget --quiet -O - https://www.postgresql.org/media/keys/ACCC4CF8.asc | sudo apt-key add -
        (저장소 추가)
        echo "deb http://apt.postgresql.org/pub/repos/apt/ $(lsb_release -cs)-pgdg main" | sudo tee /etc/apt/sources.list.d/pgdg.list
        (패키지 목록 업데이트)
        sudo apt update
    - 3. postgreSQL 15 설치
        sudo apt install postgresql-15 postgresql-contrib-15
    - 4. postgreSQL 서비스 시작
        sudo systemctl start postgresql
    - 5. postgreSQL 서비스 자동 실행
        sudo systemctl enable postgresql
    - 6. PostgreSQL superuser(postgres) 비밀번호 설정 (선택사항)
        sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'password';"
        ※ 만들고 싶을 땐 : CREATE USER a401 WITH PASSWORD '원하는비밀번호';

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