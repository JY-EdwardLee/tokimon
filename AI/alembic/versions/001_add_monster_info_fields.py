"""add monster info fields to user_monster_pair

Revision ID: 001
Revises: 
Create Date: 2025-09-15 12:19:50.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Check if user_monster_pair table exists before adding columns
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
        # Use IF NOT EXISTS to make this migration idempotent on PostgreSQL
        op.execute("ALTER TABLE user_monster_pair ADD COLUMN IF NOT EXISTS monster_name VARCHAR(100)")
        op.execute("ALTER TABLE user_monster_pair ADD COLUMN IF NOT EXISTS user_nickname VARCHAR(100)")
        op.execute("ALTER TABLE user_monster_pair ADD COLUMN IF NOT EXISTS monster_traits TEXT")
    else:
        # Table doesn't exist yet, skip this migration
        # This will be handled when the table is created via SQLAlchemy metadata
        pass


def downgrade() -> None:
    # Safe drops (will error if column doesn't exist; leave as-is for strict downgrade)
    op.drop_column('user_monster_pair', 'monster_traits')
    op.drop_column('user_monster_pair', 'user_nickname')
    op.drop_column('user_monster_pair', 'monster_name')
