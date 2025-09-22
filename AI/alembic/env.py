import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
from app.db.base import Base
from app.core.config import settings
# 중요: 오토제너레이트가 모든 모델을 발견하도록 명시적으로 로드합니다.
# app/models/__init__.py가 하위 모델들을 모두 import하고 있으므로
# 아래 한 줄로 메타데이터에 모든 테이블이 등록됩니다.
from app.models import *  # noqa: F401,F403

target_metadata = Base.metadata

# Get database URL from settings
def get_url():
    # 환경별 URL 분기: 컨테이너 내부에서는 원래 DATABASE_URL, 호스트에서는 MIGRATION_DIR_URL
    import os
    if os.path.exists('/.dockerenv'):  # Docker 컨테이너 내부 감지
        url = settings.DATABASE_URL
        print("===============================================")
        print("Container environment detected")
        print("Using DATABASE_URL:", url)
        print("===============================================")
    else:  # 호스트 환경
        url = settings.MIGRATION_DIR_URL
        print("===============================================")
        print("Host environment detected")
        print("Using MIGRATION_DIR_URL:", url)
        print("===============================================")
    return url

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = config.get_main_option("sqlalchemy.url") or get_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """In this scenario we need to create an Engine
    and associate a connection with the context.

    """

    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = get_url()
    
    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""

    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
