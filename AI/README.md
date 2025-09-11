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