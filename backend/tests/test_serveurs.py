import json

import pytest

from app.routes import serveurs as module_serveurs


def test_liste_paginee_et_triee(client, lecteur):
    reponse = client.get("/api/serveurs", params={"taille": 3}, headers=lecteur)
    corps = reponse.json()
    assert corps["total"] == 9
    assert [s["nom"] for s in corps["elements"]] == ["cache-prod-01", "ci-runner-01", "db-preprod-01"]


@pytest.mark.parametrize(
    ("filtres", "attendu"),
    [
        ({"environnement": "preproduction"}, 2),
        ({"statut": "hors_service"}, 1),
        ({"groupe": "web"}, 3),
        ({"recherche": "debian"}, 3),
        ({"recherche": "10.0.1."}, 2),
        ({"environnement": "production", "groupe": "web"}, 2),
    ],
)
def test_filtres(client, lecteur, filtres, attendu):
    assert client.get("/api/serveurs", params=filtres, headers=lecteur).json()["total"] == attendu


def test_creer_puis_lire(client, admin, nouveau_serveur):
    cree = client.post("/api/serveurs", json=nouveau_serveur, headers=admin)
    assert cree.status_code == 201
    serveur = cree.json()
    assert serveur["statut"] == "actif"
    assert serveur["port_ssh"] == 22
    assert client.get(f"/api/serveurs/{serveur['id']}", headers=admin).json()["nom"] == "api-prod-01"


def test_nom_en_double_refuse(client, admin, nouveau_serveur):
    nouveau_serveur["nom"] = "web-prod-01"
    reponse = client.post("/api/serveurs", json=nouveau_serveur, headers=admin)
    assert reponse.status_code == 409


@pytest.mark.parametrize(
    ("champ", "valeur"),
    [("adresse_ip", "999.1.1.1"), ("nom", "Nom Avec Espaces"), ("groupe", "1groupe"), ("port_ssh", 70000)],
)
def test_validation(client, admin, nouveau_serveur, champ, valeur):
    nouveau_serveur[champ] = valeur
    assert client.post("/api/serveurs", json=nouveau_serveur, headers=admin).status_code == 422


def test_ipv6_acceptee(client, admin, nouveau_serveur):
    nouveau_serveur["adresse_ip"] = "2001:db8::10"
    assert client.post("/api/serveurs", json=nouveau_serveur, headers=admin).status_code == 201


def test_modifier_partiellement(client, admin):
    reponse = client.patch("/api/serveurs/1", json={"statut": "maintenance", "ram_go": 16}, headers=admin)
    assert reponse.status_code == 200
    corps = reponse.json()
    assert (corps["statut"], corps["ram_go"], corps["nom"]) == ("maintenance", 16, "web-prod-01")


def test_supprimer(client, admin):
    assert client.delete("/api/serveurs/1", headers=admin).status_code == 204
    assert client.get("/api/serveurs/1", headers=admin).status_code == 404


def test_lecteur_ne_peut_pas_modifier(client, lecteur, nouveau_serveur):
    assert client.post("/api/serveurs", json=nouveau_serveur, headers=lecteur).status_code == 403
    assert client.patch("/api/serveurs/1", json={"cpu": 2}, headers=lecteur).status_code == 403
    assert client.delete("/api/serveurs/1", headers=lecteur).status_code == 403


def test_serveur_introuvable(client, admin):
    assert client.patch("/api/serveurs/999", json={"cpu": 2}, headers=admin).status_code == 404


@pytest.mark.parametrize("joignable", [True, False])
def test_verification_ssh(client, lecteur, monkeypatch, joignable):
    async def faux_test(hote, port, delai=2.0):
        assert (hote, port) == ("10.0.1.11", 22)
        return joignable

    monkeypatch.setattr(module_serveurs, "port_ouvert", faux_test)
    corps = client.post("/api/serveurs/1/verifier", headers=lecteur).json()
    assert corps["joignable"] is joignable
    assert corps["derniere_verification"] is not None


async def test_port_ouvert_reel_sur_port_ferme():
    assert await module_serveurs.port_ouvert("127.0.0.1", 1, delai=0.5) is False


def test_les_actions_sont_journalisees(client, admin, nouveau_serveur):
    client.post("/api/serveurs", json=nouveau_serveur, headers=admin)
    client.delete("/api/serveurs/1", headers=admin)
    journal = client.get("/api/journal", headers=admin).json()
    assert [(e["action"], e["cible"]) for e in journal[:2]] == [
        ("suppression", "web-prod-01"),
        ("création", "api-prod-01"),
    ]


def test_modification_valide_aussi_le_format(client, admin):
    assert client.patch("/api/serveurs/1", json={"groupe": "Web Front"}, headers=admin).status_code == 422


@pytest.mark.parametrize(
    ("tri", "ordre", "premier"),
    [("nom", "desc", "web-prod-02"), ("adresse_ip", "asc", "web-prod-01"), ("systeme", "asc", "old-ftp-01")],
)
def test_tri(client, lecteur, tri, ordre, premier):
    corps = client.get("/api/serveurs", params={"tri": tri, "ordre": ordre}, headers=lecteur).json()
    assert corps["elements"][0]["nom"] == premier


def test_tri_refuse_une_colonne_inconnue(client, lecteur):
    assert client.get("/api/serveurs", params={"tri": "mot_de_passe"}, headers=lecteur).status_code == 422


def test_interfaces_reseau(client, admin, nouveau_serveur):
    nouveau_serveur["interfaces"] = [
        {"nom": "eth1", "adresse_ip": "192.168.10.5", "role": "administration"},
        {"nom": "eth2", "adresse_ip": "172.16.0.5", "role": "sauvegarde"},
    ]
    serveur = client.post("/api/serveurs", json=nouveau_serveur, headers=admin).json()
    assert [i["nom"] for i in serveur["interfaces"]] == ["eth1", "eth2"]

    modifie = client.patch(f"/api/serveurs/{serveur['id']}", json={"interfaces": []}, headers=admin).json()
    assert modifie["interfaces"] == []


@pytest.mark.parametrize(
    "interfaces",
    [
        [{"nom": "eth1", "adresse_ip": "10.0.0.1"}, {"nom": "eth1", "adresse_ip": "10.0.0.2"}],
        [{"nom": "eth1", "adresse_ip": "10.0.0.1"}, {"nom": "eth2", "adresse_ip": "10.0.0.1"}],
        [{"nom": "Eth 1", "adresse_ip": "10.0.0.1"}],
        [{"nom": "eth1", "adresse_ip": "10.0.0.999"}],
        [{"nom": "eth1", "adresse_ip": "10.0.0.1", "role": "inconnu"}],
        [{"nom": f"eth{n}", "adresse_ip": f"10.0.0.{n}"} for n in range(9)],
    ],
)
def test_interfaces_invalides(client, admin, nouveau_serveur, interfaces):
    nouveau_serveur["interfaces"] = interfaces
    assert client.post("/api/serveurs", json=nouveau_serveur, headers=admin).status_code == 422


def _lire_evenements(texte: str) -> list[tuple[str, dict]]:
    evenements = []
    for bloc in texte.strip().split("\n\n"):
        lignes = dict(ligne.split(": ", 1) for ligne in bloc.splitlines())
        evenements.append((lignes["event"], json.loads(lignes["data"])))
    return evenements


def test_verification_de_groupe_en_flux(client, lecteur, monkeypatch):
    async def faux_test(hote, port, delai=2.0):
        return hote.endswith(".11")

    monkeypatch.setattr(module_serveurs, "port_ouvert", faux_test)
    reponse = client.post("/api/serveurs/verifications", params={"groupe": "web"}, headers=lecteur)
    assert reponse.headers["content-type"].startswith("text/event-stream")

    evenements = _lire_evenements(reponse.text)
    assert evenements[0] == ("debut", {"total": 3})
    resultats = {d["nom"]: d["joignable"] for nom, d in evenements if nom == "resultat"}
    assert resultats == {"web-prod-01": True, "web-preprod-01": True, "web-prod-02": False}
    assert evenements[-1] == ("fin", {"total": 3, "joignables": 2})

    # Les résultats sont enregistrés et journalisés.
    assert client.get("/api/serveurs/2", headers=lecteur).json()["joignable"] is False
    dernier = client.get("/api/journal", headers=lecteur).json()[0]
    assert (dernier["cible"], dernier["action"]) == ("3 serveur(s)", "vérification SSH (2 joignable(s))")


def test_serveur_ancien_sans_interfaces(client, lecteur, session):
    """Ligne créée avant l'ajout de la colonne interfaces (valeur NULL en base)."""
    serveur = session.get(module_serveurs.Serveur, 1)
    serveur.interfaces = None
    session.add(serveur)
    session.commit()
    assert client.get("/api/serveurs/1", headers=lecteur).json()["interfaces"] == []
    assert client.get("/api/serveurs", headers=lecteur).status_code == 200
