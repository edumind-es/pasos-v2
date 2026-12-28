"""Borrar un tablero: solo el propietario, y arrastra lo que cuelga de él."""

from __future__ import annotations

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db_session
from app.core.security import create_access_token
from app.main import app
from app.models.share import BoardShare
from app.models.user import User


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _cabecera(user_id: str) -> dict[str, str]:
    token, _ = create_access_token(user_id)
    return {"Authorization": f"Bearer {token}"}


def _crear_usuario(db_session: Session, user_id: str) -> User:
    user = User(
        id=user_id,
        email=f"{user_id}@example.com",
        display_name=user_id,
        password_hash="hashed-password",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    return user


def _crear_tablero(client: TestClient, user_id: str) -> str:
    payload = {
        "title": "Lengua",
        "snapshot": {
            "columns": [{"id": "todo", "title": "Por hacer", "order": 0}],
            "tasks": [],
        },
    }
    response = client.post("/api/v1/boards", json=payload, headers=_cabecera(user_id))
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_el_propietario_borra_el_tablero_y_sus_comparticiones(
    client: TestClient, db_session: Session
) -> None:
    docente = _crear_usuario(db_session, "docente")
    board_id = _crear_tablero(client, docente.id)

    share = client.post(
        f"/api/v1/boards/{board_id}/share",
        json={"permission": "viewer", "ttl_hours": 24},
        headers=_cabecera(docente.id),
    )
    assert share.status_code in (200, 201), share.text

    response = client.delete(f"/api/v1/boards/{board_id}", headers=_cabecera(docente.id))
    assert response.status_code == 204

    sigue = client.get(f"/api/v1/boards/{board_id}", headers=_cabecera(docente.id))
    assert sigue.status_code == 404
    comparticiones = db_session.scalars(select(BoardShare).where(BoardShare.board_id == board_id))
    assert comparticiones.first() is None


def test_quien_no_es_propietario_no_puede_borrar(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    otra = _crear_usuario(db_session, "otra")
    board_id = _crear_tablero(client, docente.id)

    response = client.delete(f"/api/v1/boards/{board_id}", headers=_cabecera(otra.id))
    assert response.status_code in (403, 404)

    sigue = client.get(f"/api/v1/boards/{board_id}", headers=_cabecera(docente.id))
    assert sigue.status_code == 200
