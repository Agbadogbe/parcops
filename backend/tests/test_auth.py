def test_connexion_renvoie_un_jeton_et_l_utilisateur(client):
    reponse = client.post("/api/auth/connexion", data={"username": "admin@parcops.local", "password": "admin1234"})
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps["token_type"] == "bearer"
    assert corps["utilisateur"]["role"] == "admin"
    assert "mot_de_passe_hash" not in corps["utilisateur"]


def test_email_insensible_a_la_casse(client):
    reponse = client.post("/api/auth/connexion", data={"username": "ADMIN@parcops.local", "password": "admin1234"})
    assert reponse.status_code == 200


def test_mauvais_mot_de_passe(client):
    reponse = client.post("/api/auth/connexion", data={"username": "admin@parcops.local", "password": "faux"})
    assert reponse.status_code == 401


def test_routes_protegees_sans_jeton(client):
    assert client.get("/api/serveurs").status_code == 401
    assert client.get("/api/statistiques").status_code == 401


def test_jeton_invalide(client):
    reponse = client.get("/api/auth/moi", headers={"Authorization": "Bearer nimportequoi"})
    assert reponse.status_code == 401


def test_moi(client, lecteur):
    reponse = client.get("/api/auth/moi", headers=lecteur)
    assert reponse.json()["email"] == "lecteur@parcops.local"
