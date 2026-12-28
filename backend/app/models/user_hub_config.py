from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin
from app.models.board import SnapshotType


class UserHubConfig(TimestampMixin, Base):
    """Hub de aula de un docente (áreas, franjas y celdas del horario).

    Una fila por usuario: el hub es una única configuración que se comparte
    entre todos sus dispositivos. `config` guarda el JSON tal cual lo manda el
    navegador; `client_updated_at` es la marca de tiempo del último cambio
    según el navegador, que es la que decide qué copia gana al fusionar.
    """

    __tablename__ = "user_hub_configs"

    user_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    config: Mapped[dict] = mapped_column(SnapshotType, nullable=False, default=dict)
    client_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
