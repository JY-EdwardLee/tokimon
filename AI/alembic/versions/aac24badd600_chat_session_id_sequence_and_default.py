"""chat_session id sequence and default

Revision ID: aac24badd600
Revises: eb7f65c82243
Create Date: 2025-09-22 12:38:32.629878

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'aac24badd600'
down_revision: Union[str, Sequence[str], None] = 'eb7f65c82243'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
