"""alter speech_style String to Integer

Revision ID: 27b62d142216
Revises: b2d2780c4cb8
Create Date: 2025-09-23 14:16:11.532049

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '27b62d142216'
down_revision: Union[str, Sequence[str], None] = 'b2d2780c4cb8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Check if user_monster_pair table exists before modifying it
    connection = op.get_bind()
    
    # Check if table exists
    table_exists = connection.execute(
        sa.text("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'user_monster_pair'
            )
        """)
    ).scalar()
    
    if table_exists:
        # Check if speech_style column exists
        column_exists = connection.execute(
            sa.text("""
                SELECT EXISTS (
                    SELECT FROM information_schema.columns 
                    WHERE table_schema = 'public' 
                    AND table_name = 'user_monster_pair'
                    AND column_name = 'speech_style'
                )
            """)
        ).scalar()
        
        if column_exists:
            # 1단계: 기존 데이터를 정수로 매핑 (기본값 1)
            op.execute("""
                UPDATE user_monster_pair 
                SET speech_style = CASE 
                    WHEN speech_style = 'default' THEN '1'
                    WHEN speech_style = 'cute' THEN '2'
                    WHEN speech_style = 'cold' THEN '3'
                    WHEN speech_style = 'sosim' THEN '4'
                    WHEN speech_style IS NULL THEN '1'
                    ELSE '1'
                END
            """)
            
            # 2단계: USING 절을 사용하여 안전하게 타입 변환
            op.execute("""
                ALTER TABLE user_monster_pair 
                ALTER COLUMN speech_style TYPE INTEGER 
                USING speech_style::INTEGER
            """)
    else:
        # Table doesn't exist yet, skip this migration
        pass


def downgrade() -> None:
    """Downgrade schema."""
    # 정수를 다시 문자열로 변환
    op.execute("""
        ALTER TABLE user_monster_pair 
        ALTER COLUMN speech_style TYPE VARCHAR(50) 
        USING CASE 
            WHEN speech_style = 1 THEN 'default'
            WHEN speech_style = 2 THEN 'cute'
            WHEN speech_style = 3 THEN 'cold'
            WHEN speech_style = 4 THEN 'sosim'
            ELSE 'default'
        END
    """)
    op.alter_column('user_monster_pair', 'speech_style',
               existing_type=sa.Integer(),
               type_=sa.VARCHAR(length=50),
               existing_nullable=True)
