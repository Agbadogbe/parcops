"""Inventaire au format JSON attendu par Ansible (script d'inventaire dynamique)."""

import re
from typing import Any

from fastapi import APIRouter, Depends
from sqlmodel import select

from app.models import Serveur, Statut
from app.security import SessionDep, acces_inventaire

router = APIRouter(prefix="/api/inventaire", tags=["Inventaire Ansible"])


def nom_de_groupe(texte: str) -> str:
    """Ansible n'accepte que lettres, chiffres et _ dans un nom de groupe."""
    return re.sub(r"[^a-z0-9_]", "_", texte.lower())


def construire_inventaire(serveurs: list[Serveur]) -> dict[str, Any]:
    inventaire: dict[str, Any] = {"_meta": {"hostvars": {}}, "all": {"children": []}}
    enfants: set[str] = set()

    for serveur in serveurs:
        for groupe in (
            serveur.groupe,
            serveur.environnement.value,
            *[f"tag_{nom_de_groupe(e)}" for e in serveur.etiquettes],
        ):
            inventaire.setdefault(groupe, {"hosts": []})["hosts"].append(serveur.nom)
            enfants.add(groupe)
        inventaire["_meta"]["hostvars"][serveur.nom] = {
            "ansible_host": serveur.adresse_ip,
            "ansible_user": serveur.utilisateur_ssh,
            "ansible_port": serveur.port_ssh,
            "parcops_environnement": serveur.environnement.value,
            "parcops_systeme": serveur.systeme,
            "parcops_etiquettes": serveur.etiquettes,
            "parcops_interfaces": serveur.interfaces or [],
        }

    inventaire["all"]["children"] = sorted(enfants)
    return inventaire


@router.get("/ansible", dependencies=[Depends(acces_inventaire)])
def inventaire_ansible(session: SessionDep, inclure_maintenance: bool = False) -> dict[str, Any]:
    """Seuls les serveurs actifs sont exposés, sauf si `inclure_maintenance=true`."""
    statuts = [Statut.actif, Statut.maintenance] if inclure_maintenance else [Statut.actif]
    serveurs = session.exec(select(Serveur).where(Serveur.statut.in_(statuts)).order_by(Serveur.nom)).all()
    return construire_inventaire(list(serveurs))
