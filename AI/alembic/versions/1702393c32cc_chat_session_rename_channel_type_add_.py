"""chat_session: rename channel->type, add argument

Revision ID: 1702393c32cc
Revises: 001
Create Date: 2025-09-18 20:56:34.218205

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '1702393c32cc'
down_revision: Union[str, Sequence[str], None] = '001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # chat_session.channel -> chat_session.type (rename), if channel exists
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'channel'
            ) THEN
                ALTER TABLE chat_session RENAME COLUMN channel TO type;
            END IF;
        END$$;
        """
    )
    # chat_session.argument 추가 (없을 때만)
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'argument'
            ) THEN
                ALTER TABLE chat_session ADD COLUMN argument VARCHAR(64);
            END IF;
        END$$;
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    # rollback: chat_session.argument 삭제 (있을 때만), chat_session.type -> channel (있을 때만 rename back)
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'argument'
            ) THEN
                ALTER TABLE chat_session DROP COLUMN argument;
            END IF;
        END$$;
        """
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'type'
            ) AND NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'chat_session' AND column_name = 'channel'
            ) THEN
                ALTER TABLE chat_session RENAME COLUMN type TO channel;
            END IF;
        END$$;
        """
    )
