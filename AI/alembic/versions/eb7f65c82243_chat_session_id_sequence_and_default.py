"""chat_session id sequence and default

Revision ID: eb7f65c82243
Revises: 52ce6b68dab1
Create Date: 2025-09-22 12:31:07.525295

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'eb7f65c82243'
down_revision: Union[str, Sequence[str], None] = '52ce6b68dab1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    # Check if chat_session table exists before modifying it
    connection = op.get_bind()
    
    # Check if table exists
    table_exists = connection.execute(
        sa.text("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'chat_session'
            )
        """)
    ).scalar()
    
    # 1) 시퀀스 생성 (이미 있으면 패스)
    op.execute("CREATE SEQUENCE IF NOT EXISTS chat_session_id_seq")

    if table_exists:
        # 2) chat_session.id 컬럼의 DEFAULT를 nextval 시퀀스로 설정
        #    주의: id 컬럼이 String(varchar)이므로 ::text 캐스팅 필요
        op.execute("""
            ALTER TABLE chat_session
            ALTER COLUMN id SET DEFAULT nextval('chat_session_id_seq')::text
        """)

        # 3) 시퀀스 소유권을 컬럼에 연결 (드롭 시퀀스 정리 및 일관성)
        #    존재하지 않을 수도 있으니 오류 무시를 위해 DO 블록 사용 X, 단순 실행
        op.execute("ALTER SEQUENCE chat_session_id_seq OWNED BY chat_session.id")
        
        # 4) 시퀀스 시작값을 기존 데이터 최대값+1로 설정
        op.execute("""
            SELECT setval('chat_session_id_seq', 
                COALESCE((SELECT MAX(id::integer) FROM chat_session), 0) + 1, 
                false)
        """)
    else:
        # Table doesn't exist yet, just create the sequence
        # The table will be created with the proper default via SQLAlchemy metadata
        pass


def downgrade():
    # DEFAULT 해제 (필요시)
    op.execute("""
        ALTER TABLE chat_session
        ALTER COLUMN id DROP DEFAULT
    """)
    # 시퀀스 제거
    op.execute("DROP SEQUENCE IF EXISTS chat_session_id_seq")
