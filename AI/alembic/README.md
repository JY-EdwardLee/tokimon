Generic single-database configuration with an async dbapi.

- Alembic 엔트리: 
    - AI/alembic/env.py
    - target_metadata = Base.metadata로 오토제너레이트 기준이 설정됨
    - DB URL은 app.core.config.settings.DATABASE_URL을 사용
- 엔진/베이스: 
    - AI/app/db/base.py
    - Base = declarative_base() 및 engine 정의
- 테이블 생성 폴백: 
    - AI/app/db/database.py
    - create_tables()가 모든 모델을 명시적으로 import 후 Base.metadata.create_all 수행

## 모델(DB) 변경
1. 모델 수정
    - app/models/ 모델 클래스 변경
    - app/models/__init__.py에 모델을 명시적으로 import
    - AI/app/db/database.py에 모델을 명시적으로 import

2. 마이그레이션 생성
    - AI/에서 새 리비전(변경사항) 생성
    alembic revision --autogenerate -m "feat: add xyz column to table abc"
    => AI/alembic/versions/에 새 리비전 파일 생성
    ※ 리비전 파일을 직접 열어서 변경 사항을 검토해주세요.

3. 마이그레이션 실행
3-1. 개발 환경
    - 자동으로 실행
    - main.py에서 alembic upgrade head 실행

3-2. 운영 환경
    - 마이그레이션 파일 배포
        alembic upgrade head
    ※ 운영 환경에서 마이그레이션을 수동으로 실행할 때는 반드시 DB 백업을 수행해주세요.
    - 에러 발생 시
       (직전 버전) alembic downgrade -1
       (특정 버전) alembic downgrade <version>


### 권장 스크립트/명령 모음(Windows 기준)

- 새 리비전 생성
    cd AI
    alembic revision --autogenerate -m "feat: add new table session_history"

- 마이그레이션 적용
    alembic upgrade head

- 특정 리비전까지 다운/업
    alembic downgrade -1
    alembic upgrade <revision_id>
    
- 현재 헤드 확인
    alembic heads

- 히스토리 확인
    alembic history --verbose