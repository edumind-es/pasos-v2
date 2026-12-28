"""Hub de aula guardado en el servidor: uno por usuario, gana el más reciente."""

from __future__ import annotations

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.db import get_db_session
from app.core.security import create_access_token
from app.main import app
from app.models.user import User


def _crear_usuario(db_session: Session, user_id: str) -> User:
    user = User(
        id=user_id,
        email=f"{user_id}@pasos.test",
        display_name=user_id,
        password_hash="hashed-password",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    return user


def _auth(user_id: str) -> dict[str, str]:
    token, _ = create_access_token(user_id)
    return {"Authorization": f"Bearer {token}"}


def _hub(nombre: str = "Lengua") -> dict[str, object]:
    return {
        "areas": [{"id": "a1", "name": nombre, "color": "#e8613f", "order": 0}],
        "periods": [{"id": "p1", "start": "09:00", "end": "09:50"}],
        "slots": {"p1:1": {"areaId": "a1", "boardId": "b1"}, "p1:2": {"areaId": "a1"}},
    }


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_sin_hub_guardado_devuelve_vacio(client: TestClient, db_session: Session) -> None:
    _crear_usuario(db_session, "docente1")
    respuesta = client.get("/api/v1/hub", headers=_auth("docente1"))
    assert respuesta.status_code == 200
    assert respuesta.json() == {"config": None, "updated_at": None}


def test_sin_sesion_no_hay_hub(client: TestClient) -> None:
    assert client.get("/api/v1/hub").status_code == 401
    assert (
        client.put(
            "/api/v1/hub", json={"config": _hub(), "updated_at": "2026-10-14T10:00:00Z"}
        ).status_code
        == 401
    )


def test_guardar_y_leer_el_hub(client: TestClient, db_session: Session) -> None:
    _crear_usuario(db_session, "docente1")
    cabeceras = _auth("docente1")

    guardado = client.put(
        "/api/v1/hub",
        headers=cabeceras,
        json={"config": _hub(), "updated_at": "2026-10-14T10:00:00Z"},
    )
    assert guardado.status_code == 200, guardado.text
    cuerpo = guardado.json()
    assert cuerpo["config"]["areas"][0]["name"] == "Lengua"
    assert cuerpo["config"]["slots"]["p1:2"] == {"areaId": "a1", "boardId": None}
    assert cuerpo["updated_at"].startswith("2026-10-14T10:00:00")

    leido = client.get("/api/v1/hub", headers=cabeceras)
    assert leido.status_code == 200
    assert leido.json()["config"] == cuerpo["config"]


def test_un_envio_mas_antiguo_no_pisa_al_reciente(client: TestClient, db_session: Session) -> None:
    _crear_usuario(db_session, "docente1")
    cabeceras = _auth("docente1")

    client.put(
        "/api/v1/hub",
        headers=cabeceras,
        json={"config": _hub("Matemáticas"), "updated_at": "2026-10-14T12:00:00Z"},
    )
    # La tablet manda una copia vieja: el servidor contesta con la buena y no la sobrescribe.
    respuesta = client.put(
        "/api/v1/hub",
        headers=cabeceras,
        json={"config": _hub("Lengua"), "updated_at": "2026-10-14T09:00:00Z"},
    )
    assert respuesta.status_code == 200
    assert respuesta.json()["config"]["areas"][0]["name"] == "Matemáticas"
    assert respuesta.json()["updated_at"].startswith("2026-10-14T12:00:00")

    # Una más reciente sí sustituye.
    respuesta = client.put(
        "/api/v1/hub",
        headers=cabeceras,
        json={"config": _hub("Lengua"), "updated_at": "2026-10-14T13:00:00Z"},
    )
    assert respuesta.json()["config"]["areas"][0]["name"] == "Lengua"


def test_cada_usuario_tiene_su_hub(client: TestClient, db_session: Session) -> None:
    _crear_usuario(db_session, "docente1")
    _crear_usuario(db_session, "docente2")
    client.put(
        "/api/v1/hub",
        headers=_auth("docente1"),
        json={"config": _hub(), "updated_at": "2026-10-14T10:00:00Z"},
    )
    assert client.get("/api/v1/hub", headers=_auth("docente2")).json()["config"] is None


def test_rechaza_colores_y_horas_invalidos(client: TestClient, db_session: Session) -> None:
    _crear_usuario(db_session, "docente1")
    cabeceras = _auth("docente1")
    malo = _hub()
    malo["areas"][0]["color"] = "rojo"  # type: ignore[index]
    assert (
        client.put(
            "/api/v1/hub",
            headers=cabeceras,
            json={"config": malo, "updated_at": "2026-10-14T10:00:00Z"},
        ).status_code
        == 422
    )

    malo = _hub()
    malo["periods"][0]["start"] = "25:00"  # type: ignore[index]
    assert (
        client.put(
            "/api/v1/hub",
            headers=cabeceras,
            json={"config": malo, "updated_at": "2026-10-14T10:00:00Z"},
        ).status_code
        == 422
    )
