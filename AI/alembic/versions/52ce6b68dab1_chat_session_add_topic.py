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
    # chat_session.topic 추가
    op.add_column('chat_session', sa.Column('topic', sa.String(length=64), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    # chat_session.topic 제거
    op.drop_column('chat_session', 'topic')
