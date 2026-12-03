"""Comptes et serveurs de démonstration créés au premier démarrage."""

from sqlmodel import Session, select

from app.config import settings
from app.models import Environnement, Role, Serveur, Statut, Utilisateur
from app.security import hasher

SERVEURS_DEMO = [
    (
        "web-prod-01",
        "10.0.1.11",
        "Ubuntu 24.04",
        Environnement.production,
        "web",
        Statut.actif,
        4,
        8,
        ["nginx", "public"],
    ),
    (
        "web-prod-02",
        "10.0.1.12",
        "Ubuntu 24.04",
        Environnement.production,
        "web",
        Statut.actif,
        4,
        8,
        ["nginx", "public"],
    ),
    (
        "db-prod-01",
        "10.0.2.21",
        "Debian 12",
        Environnement.production,
        "bdd",
        Statut.actif,
        8,
        32,
        ["postgresql", "sauvegarde"],
    ),
    ("cache-prod-01", "10.0.2.31", "Debian 12", Environnement.production, "cache", Statut.maintenance, 2, 4, ["redis"]),
    ("web-preprod-01", "10.1.1.11", "Ubuntu 24.04", Environnement.preproduction, "web", Statut.actif, 2, 4, ["nginx"]),
    ("db-preprod-01", "10.1.2.21", "Debian 12", Environnement.preproduction, "bdd", Statut.actif, 4, 8, ["postgresql"]),
    (
        "ci-runner-01",
        "10.2.0.5",
        "Rocky Linux 9",
        Environnement.developpement,
        "outils",
        Statut.actif,
        8,
        16,
        ["gitlab-runner"],
    ),
    (
        "monitoring-01",
        "10.2.0.9",
        "Ubuntu 22.04",
        Environnement.developpement,
        "outils",
        Statut.actif,
        2,
        4,
        ["prometheus", "grafana"],
    ),
    ("old-ftp-01", "10.9.9.9", "CentOS 7", Environnement.production, "legacy", Statut.hors_service, 1, 2, ["a-migrer"]),
]


def initialiser(session: Session, avec_serveurs: bool) -> None:
    if session.exec(select(Utilisateur)).first() is None:
        session.add(
            Utilisateur(
                email=settings.admin_email,
                nom="Administrateur",
                mot_de_passe_hash=hasher(settings.admin_mot_de_passe),
                role=Role.admin,
            )
        )
        session.add(
            Utilisateur(
                email="lecteur@parcops.local", nom="Lecteur", mot_de_passe_hash=hasher("lecteur1234"), role=Role.lecteur
            )
        )
    if avec_serveurs and session.exec(select(Serveur)).first() is None:
        for nom, ip, systeme, env, groupe, statut, cpu, ram, tags in SERVEURS_DEMO:
            session.add(
                Serveur(
                    nom=nom,
                    adresse_ip=ip,
                    systeme=systeme,
                    environnement=env,
                    groupe=groupe,
                    statut=statut,
                    cpu=cpu,
                    ram_go=ram,
                    etiquettes=tags,
                )
            )
    session.commit()
