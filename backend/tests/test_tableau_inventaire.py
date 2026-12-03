def test_statistiques(client, lecteur):
    stats = client.get("/api/statistiques", headers=lecteur).json()
    assert stats["total"] == 9
    assert stats["par_environnement"] == {"production": 5, "developpement": 2, "preproduction": 2}
    assert stats["par_statut"]["hors_service"] == 1
    assert stats["injoignables"] == 0


def test_inventaire_refuse_sans_jeton(client):
    assert client.get("/api/inventaire/ansible").status_code == 401
    assert client.get("/api/inventaire/ansible", headers={"X-Inventaire-Token": "faux"}).status_code == 401


def test_inventaire_au_format_ansible(client):
    inv = client.get("/api/inventaire/ansible", headers={"X-Inventaire-Token": "jeton-inventaire-test"}).json()
    # Seuls les 7 serveurs actifs : cache-prod-01 (maintenance) et old-ftp-01 (hors service) sont exclus.
    assert len(inv["_meta"]["hostvars"]) == 7
    assert sorted(inv["web"]["hosts"]) == ["web-preprod-01", "web-prod-01", "web-prod-02"]
    assert inv["production"]["hosts"] == ["db-prod-01", "web-prod-01", "web-prod-02"]
    assert "cache" not in inv
    assert inv["tag_postgresql"]["hosts"] == ["db-preprod-01", "db-prod-01"]
    assert inv["_meta"]["hostvars"]["db-prod-01"]["ansible_host"] == "10.0.2.21"
    assert "web" in inv["all"]["children"]
    # « gitlab-runner » devient un nom de groupe valide pour Ansible.
    assert inv["tag_gitlab_runner"]["hosts"] == ["ci-runner-01"]


def test_inventaire_avec_maintenance_et_jwt(client, lecteur):
    inv = client.get("/api/inventaire/ansible", params={"inclure_maintenance": True}, headers=lecteur).json()
    assert inv["cache"]["hosts"] == ["cache-prod-01"]


def test_sante(client):
    assert client.get("/api/sante").json() == {"statut": "ok"}


def test_inventaire_expose_les_interfaces(client, admin):
    interfaces = [{"nom": "eth1", "adresse_ip": "192.168.10.11", "role": "administration"}]
    client.patch("/api/serveurs/1", json={"interfaces": interfaces}, headers=admin)
    inv = client.get("/api/inventaire/ansible", headers=admin).json()
    assert inv["_meta"]["hostvars"]["web-prod-01"]["parcops_interfaces"] == interfaces
