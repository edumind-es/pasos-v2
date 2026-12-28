"""Hub de aula por usuario, guardado en el servidor.

Hasta ahora el hub (áreas con color, franjas del horario y qué tablero se
abre en cada celda) vivía solo en el almacenamiento local del navegador, así
que el horario montado en la tablet no aparecía en el ordenador. Esta tabla
guarda una configuración por usuario para compartirla entre dispositivos.

Solo añade; no toca nada existente.

Revision ID: 20261014_0012
Revises: 20260825_0011
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20261014_0012"
down_revision = "20260825_0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_hub_configs",
        sa.Column("user_id", sa.String(length=32), nullable=False),
        sa.Column(
            "config",
            sa.JSON().with_variant(postgresql.JSONB(), "postgresql"),
            nullable=False,
        ),
        sa.Column("client_updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_user_hub_configs")),
    )


def downgrade() -> None:
    op.drop_table("user_hub_configs")
