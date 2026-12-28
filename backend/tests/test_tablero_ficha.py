"""La ficha del tablero (asignatura, grupo, fecha prevista, unidad) viaja con la API."""

from __future__ import annotations

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.db import get_db_session
from app.core.security import create_access_token
from app.main import app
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


SNAPSHOT = {"columns": [{"id": "todo", "title": "Por hacer", "order": 0}], "tasks": []}
FICHA = {
    "subject": "Lengua",
    "group": "3.º A",
    "scheduled_for": "2026-10-06",
    "scheduled_time": "09:50",
    "unit": "UD 2",
}


def test_la_ficha_se_guarda_al_crear_y_se_devuelve(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    creado = client.post(
        "/api/v1/boards",
        json={"title": "Dictado", "snapshot": SNAPSHOT, "metadata": FICHA},
        headers=_cabecera(docente.id),
    )
    assert creado.status_code == 201, creado.text
    assert creado.json()["metadata"] == FICHA

    listado = client.get("/api/v1/boards", headers=_cabecera(docente.id))
    assert listado.status_code == 200
    assert listado.json()[0]["metadata"] == FICHA


def test_sin_ficha_la_respuesta_trae_null(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    creado = client.post(
        "/api/v1/boards",
        json={"title": "Dictado", "snapshot": SNAPSHOT},
        headers=_cabecera(docente.id),
    )
    assert creado.status_code == 201, creado.text
    assert creado.json()["metadata"] is None


def test_actualizar_solo_la_ficha_persiste(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    creado = client.post(
        "/api/v1/boards",
        json={"title": "Dictado", "snapshot": SNAPSHOT, "metadata": FICHA},
        headers=_cabecera(docente.id),
    )
    board_id = creado.json()["id"]

    nueva = {"subject": "Matemáticas", "scheduled_for": "2026-10-13"}
    actualizado = client.put(
        f"/api/v1/boards/{board_id}",
        json={"title": "Dictado", "snapshot": SNAPSHOT, "metadata": nueva},
        headers=_cabecera(docente.id),
    )
    assert actualizado.status_code == 200, actualizado.text
    assert actualizado.json()["metadata"] == {
        **nueva,
        "group": None,
        "scheduled_time": None,
        "unit": None,
    }

    leido = client.get(f"/api/v1/boards/{board_id}", headers=_cabecera(docente.id))
    assert leido.json()["metadata"]["subject"] == "Matemáticas"


def test_una_fecha_invalida_se_rechaza(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    creado = client.post(
        "/api/v1/boards",
        json={"title": "Dictado", "snapshot": SNAPSHOT, "metadata": {"scheduled_for": "lunes"}},
        headers=_cabecera(docente.id),
    )
    assert creado.status_code == 422


def test_una_hora_invalida_se_rechaza(client: TestClient, db_session: Session) -> None:
    docente = _crear_usuario(db_session, "docente")
    creado = client.post(
        "/api/v1/boards",
        json={"title": "Dictado", "snapshot": SNAPSHOT, "metadata": {"scheduled_time": "25:00"}},
        headers=_cabecera(docente.id),
    )
    assert creado.status_code == 422
