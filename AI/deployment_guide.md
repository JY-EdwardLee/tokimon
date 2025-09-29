# 🚀 TalkyMon AI 배포 가이드

## 📋 배포 환경별 전략

### 🔧 개발/테스트 환경
- **자동 마이그레이션**: 앱 시작 시 `alembic upgrade head` 자동 실행
- **폴백 메커니즘**: 마이그레이션 실패 시 `create_tables()` 실행
- **설정**: `DEBUG=True` 또는 `TESTING=True`

### 🏭 운영환경 배포 절차

#### 1. 환경변수 설정
```bash
export POSTGRES_SERVER=your-prod-db-host
export POSTGRES_USER=your-prod-user  
export POSTGRES_PASSWORD=your-prod-password
export POSTGRES_DB=your-prod-db
export POSTGRES_PORT=5432
export DEBUG=False
export TESTING=False
```

#### 2. 의존성 설치
```bash
uv sync --frozen
```

#### 3. DB 마이그레이션 실행
```bash
# 현재 마이그레이션 상태 확인
uv run alembic current

# 마이그레이션 실행
uv run alembic upgrade head

# 마이그레이션 히스토리 확인
uv run alembic history --verbose
```

#### 4. 애플리케이션 시작
```bash
# 개발 서버
uv run fastapi dev app/main.py --host 0.0.0.0 --port 8000

# 운영 서버 (Uvicorn)
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## 🔄 마이그레이션 관리

### 새 마이그레이션 생성
```bash
# 모델 변경 후 마이그레이션 파일 생성
uv run alembic revision --autogenerate -m "description of changes"

# 수동 마이그레이션 파일 생성
uv run alembic revision -m "manual migration"
```

### 마이그레이션 롤백
```bash
# 이전 버전으로 롤백
uv run alembic downgrade -1

# 특정 버전으로 롤백  
uv run alembic downgrade <revision_id>
```

## 🛡️ 안전한 배포 체크리스트

### 배포 전 확인사항
- [ ] 모든 마이그레이션 파일이 버전 관리에 포함됨
- [ ] 로컬에서 마이그레이션 테스트 완료
- [ ] DB 백업 완료
- [ ] 환경변수 설정 확인
- [ ] 의존성 버전 고정 (`uv.lock` 파일 확인)

### 배포 후 확인사항
- [ ] 마이그레이션 성공 확인 (`alembic current`)
- [ ] 애플리케이션 정상 시작 확인
- [ ] API 엔드포인트 동작 확인 (`/docs`)
- [ ] 로그 모니터링

## 🚨 트러블슈팅

### 마이그레이션 실패 시
```bash
# 마이그레이션 상태 확인
uv run alembic current

# 마이그레이션 히스토리 확인
uv run alembic history

# 수동으로 마이그레이션 테이블 상태 확인
psql -h $POSTGRES_SERVER -U $POSTGRES_USER -d $POSTGRES_DB -c "SELECT * FROM alembic_version;"
```

### DB 연결 문제 시
```bash
# DB 연결 테스트
psql -h $POSTGRES_SERVER -U $POSTGRES_USER -d $POSTGRES_DB -c "SELECT 1;"

# 애플리케이션 로그 확인
tail -f app.log
```

## 📝 주요 파일

- `alembic.ini`: Alembic 설정 파일
- `alembic/env.py`: 마이그레이션 환경 설정
- `alembic/versions/`: 마이그레이션 파일들
- `app/core/config.py`: 애플리케이션 설정
- `app/models/memory.py`: DB 모델 정의

## 🔗 유용한 명령어

```bash
# 현재 DB 스키마와 모델 비교
uv run alembic check

# 마이그레이션 없이 SQL만 출력
uv run alembic upgrade head --sql

# 특정 마이그레이션의 SQL 확인
uv run alembic show <revision_id>
```
