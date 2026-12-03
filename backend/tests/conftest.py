import os
from contextlib import nullcontext

os.environ["INVENTAIRE_TOKEN"] = "jeton-inventaire-test"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.database import get_session
from app.demo import initialiser
from app.main import app
from app.routes.serveurs import get_fabrique_session


@pytest.fixture
def session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        initialiser(session, avec_serveurs=True)
        yield session


@pytest.fixture
def client(session):
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_fabrique_session] = lambda: lambda: nullcontext(session)
    yield TestClient(app)
    app.dependency_overrides.clear()


def _entetes(client: TestClient, email: str, mot_de_passe: str) -> dict[str, str]:
    reponse = client.post("/api/auth/connexion", data={"username": email, "password": mot_de_passe})
    assert reponse.status_code == 200, reponse.text
    return {"Authorization": f"Bearer {reponse.json()['access_token']}"}


@pytest.fixture
def admin(client):
    return _entetes(client, "admin@parcops.local", "admin1234")


@pytest.fixture
def lecteur(client):
    return _entetes(client, "lecteur@parcops.local", "lecteur1234")


@pytest.fixture
def nouveau_serveur():
    return {
        "nom": "api-prod-01",
        "adresse_ip": "10.0.3.10",
        "systeme": "Ubuntu 24.04",
        "environnement": "production",
        "groupe": "api",
        "etiquettes": ["python", "public"],
        "cpu": 4,
        "ram_go": 8,
    }
