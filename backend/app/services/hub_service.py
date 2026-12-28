"""Hub de aula: una configuración por usuario, compartida entre dispositivos."""

from __future__ import annotations

from datetime import timezone

from sqlalchemy.orm import Session

from app.api.v1.dtos import HubConfigDTO, HubConfigPutRequest, HubConfigResponse
from app.core.errors import ApiError
from app.models.user import User
from app.models.user_hub_config import UserHubConfig

MAX_HUB_SLOTS = 500


def _response(row: UserHubConfig | None) -> HubConfigResponse:
    if row is None:
        return HubConfigResponse(config=None, updated_at=None)
    updated_at = row.client_updated_at
    # SQLite devuelve la fecha sin zona; se le devuelve la UTC con la que entró.
    if updated_at.tzinfo is None:
        updated_at = updated_at.replace(tzinfo=timezone.utc)
    return HubConfigResponse(config=HubConfigDTO.model_validate(row.config), updated_at=updated_at)


def get_hub_config(db: Session, user: User) -> HubConfigResponse:
    return _response(db.get(UserHubConfig, user.id))


def save_hub_config(db: Session, user: User, payload: HubConfigPutRequest) -> HubConfigResponse:
    """Guarda el hub del usuario. Si el servidor ya tiene uno más reciente, lo
    devuelve sin sobrescribirlo: así dos dispositivos no se pisan."""
    if len(payload.config.slots) > MAX_HUB_SLOTS:
        raise ApiError(422, "hub_too_large", "El horario tiene demasiadas celdas")

    incoming_at = payload.updated_at
    if incoming_at.tzinfo is None:
        incoming_at = incoming_at.replace(tzinfo=timezone.utc)

    row = db.get(UserHubConfig, user.id)
    if row is None:
        row = UserHubConfig(user_id=user.id, config={}, client_updated_at=incoming_at)
        db.add(row)
    else:
        current_at = row.client_updated_at
        if current_at.tzinfo is None:
            current_at = current_at.replace(tzinfo=timezone.utc)
        if current_at > incoming_at:
            return _response(row)

    row.config = payload.config.model_dump(mode="json", exclude_none=True)
    row.client_updated_at = incoming_at
    db.commit()
    db.refresh(row)
    return _response(row)
