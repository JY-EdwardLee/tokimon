"""chat_session: add topic

Revision ID: 52ce6b68dab1
Revises: 1702393c32cc
Create Date: 2025-09-18 21:21:28.702546

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '52ce6b68dab1'
down_revision: Union[str, Sequence[str], None] = '1702393c32cc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # chat_session.topic 추가 (없을 때만)
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'topic'
            ) THEN
                ALTER TABLE chat_session ADD COLUMN topic VARCHAR(64);
            END IF;
        END$$;
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    # chat_session.topic 제거 (있을 때만)
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'topic'
            ) THEN
                ALTER TABLE chat_session DROP COLUMN topic;
            END IF;
        END$$;
        """
    )
