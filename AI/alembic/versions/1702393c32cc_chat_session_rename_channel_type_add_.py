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
    # chat_session.channel -> chat_session.type (rename)
    op.alter_column('chat_session', 'channel', new_column_name='type')
    # chat_session.argument 추가
    op.add_column('chat_session', sa.Column('argument', sa.String(length=64), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    # rollback: chat_session.argument 삭제, chat_session.type -> channel (rename back)
    op.drop_column('chat_session', 'argument')
    op.alter_column('chat_session', 'type', new_column_name='channel')
