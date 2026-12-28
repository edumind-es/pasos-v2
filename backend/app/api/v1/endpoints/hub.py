from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.v1.dtos import HubConfigPutRequest, HubConfigResponse
from app.core.deps import DbSession, get_current_user
from app.models.user import User
from app.services.hub_service import get_hub_config, save_hub_config

router = APIRouter(prefix="/hub", tags=["hub"])


@router.get("", response_model=HubConfigResponse)
def get_hub_config_endpoint(
    db: DbSession,
    current_user: Annotated[User, Depends(get_current_user)],
) -> HubConfigResponse:
    return get_hub_config(db, current_user)


@router.put("", response_model=HubConfigResponse)
def put_hub_config_endpoint(
    payload: HubConfigPutRequest,
    db: DbSession,
    current_user: Annotated[User, Depends(get_current_user)],
) -> HubConfigResponse:
    return save_hub_config(db, current_user, payload)
