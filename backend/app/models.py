"""Tables et schémas d'échange de l'API."""

import re
from datetime import UTC, datetime
from enum import StrEnum
from typing import Literal

from pydantic import IPvAnyAddress, field_validator
from sqlmodel import JSON, Column, Field, SQLModel

NOM_HOTE = re.compile(r"^[a-z0-9][a-z0-9.-]*$")
NOM_GROUPE = re.compile(r"^[a-z][a-z0-9_]*$")


def _verifier_format(valeur: str | None, motif: re.Pattern[str], message: str) -> str | None:
    if valeur is not None and not motif.fullmatch(valeur):
        raise ValueError(message)
    return valeur


def maintenant() -> datetime:
    return datetime.now(UTC)


class Role(StrEnum):
    admin = "admin"
    lecteur = "lecteur"


class Environnement(StrEnum):
    production = "production"
    preproduction = "preproduction"
    developpement = "developpement"


class Statut(StrEnum):
    actif = "actif"
    maintenance = "maintenance"
    hors_service = "hors_service"


# ---------- Utilisateurs ----------


class Utilisateur(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    nom: str
    mot_de_passe_hash: str
    role: Role = Role.lecteur
    cree_le: datetime = Field(default_factory=maintenant)


class UtilisateurPublic(SQLModel):
    id: int
    email: str
    nom: str
    role: Role


class Jeton(SQLModel):
    access_token: str
    token_type: str = "bearer"
    utilisateur: UtilisateurPublic


# ---------- Serveurs ----------

NOM_INTERFACE = re.compile(r"^[a-z][a-z0-9.@-]{0,14}$")


class InterfaceReseau(SQLModel):
    """Interface réseau supplémentaire (administration, sauvegarde…)."""

    nom: str = Field(max_length=15)
    adresse_ip: str = Field(max_length=45)
    role: Literal["administration", "service", "sauvegarde"] = "service"

    @field_validator("nom")
    @classmethod
    def valider_nom(cls, valeur: str) -> str:
        return _verifier_format(valeur, NOM_INTERFACE, "nom d'interface invalide (ex. eth1, ens192)")

    @field_validator("adresse_ip")
    @classmethod
    def valider_ip(cls, valeur: str) -> str:
        return str(IPvAnyAddress(valeur))


def _verifier_interfaces(interfaces: list[InterfaceReseau] | None) -> list[InterfaceReseau] | None:
    if interfaces is None:
        return None
    if len(interfaces) > 8:
        raise ValueError("8 interfaces au maximum")
    noms = [i.nom for i in interfaces]
    if len(set(noms)) != len(noms):
        raise ValueError("deux interfaces portent le même nom")
    adresses = [i.adresse_ip for i in interfaces]
    if len(set(adresses)) != len(adresses):
        raise ValueError("deux interfaces ont la même adresse IP")
    return interfaces


class ServeurBase(SQLModel):
    nom: str = Field(min_length=2, max_length=63, index=True)
    adresse_ip: str = Field(max_length=45)
    systeme: str = Field(min_length=2, max_length=60)
    environnement: Environnement = Environnement.developpement
    groupe: str = Field(min_length=2, max_length=40)
    statut: Statut = Statut.actif
    utilisateur_ssh: str = Field(default="deploy", max_length=32)
    port_ssh: int = Field(default=22, ge=1, le=65535)
    cpu: int | None = Field(default=None, ge=1, le=512)
    ram_go: int | None = Field(default=None, ge=1, le=4096)
    description: str | None = Field(default=None, max_length=500)

    @field_validator("adresse_ip")
    @classmethod
    def valider_ip(cls, valeur: str) -> str:
        return str(IPvAnyAddress(valeur))

    @field_validator("nom")
    @classmethod
    def valider_nom(cls, valeur):
        return _verifier_format(valeur, NOM_HOTE, "minuscules, chiffres, points et tirets uniquement")

    @field_validator("groupe")
    @classmethod
    def valider_groupe(cls, valeur):
        return _verifier_format(valeur, NOM_GROUPE, "doit commencer par une lettre (minuscules, chiffres, _)")


class Serveur(ServeurBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    nom: str = Field(unique=True, index=True)
    etiquettes: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    interfaces: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    derniere_verification: datetime | None = None
    joignable: bool | None = None
    cree_le: datetime = Field(default_factory=maintenant)
    modifie_le: datetime = Field(default_factory=maintenant)


class ServeurCreation(ServeurBase):
    etiquettes: list[str] = []
    interfaces: list[InterfaceReseau] = []

    @field_validator("interfaces")
    @classmethod
    def valider_interfaces(cls, valeur):
        return _verifier_interfaces(valeur)


class ServeurModification(SQLModel):
    nom: str | None = Field(default=None, min_length=2, max_length=63)
    adresse_ip: str | None = None
    systeme: str | None = Field(default=None, min_length=2, max_length=60)
    environnement: Environnement | None = None
    groupe: str | None = Field(default=None, min_length=2, max_length=40)
    statut: Statut | None = None
    utilisateur_ssh: str | None = Field(default=None, max_length=32)
    port_ssh: int | None = Field(default=None, ge=1, le=65535)
    cpu: int | None = Field(default=None, ge=1, le=512)
    ram_go: int | None = Field(default=None, ge=1, le=4096)
    description: str | None = Field(default=None, max_length=500)
    etiquettes: list[str] | None = None
    interfaces: list[InterfaceReseau] | None = None

    @field_validator("interfaces")
    @classmethod
    def valider_interfaces(cls, valeur):
        return _verifier_interfaces(valeur)

    @field_validator("adresse_ip")
    @classmethod
    def valider_ip(cls, valeur: str | None) -> str | None:
        return None if valeur is None else str(IPvAnyAddress(valeur))

    @field_validator("nom")
    @classmethod
    def valider_nom(cls, valeur):
        return _verifier_format(valeur, NOM_HOTE, "minuscules, chiffres, points et tirets uniquement")

    @field_validator("groupe")
    @classmethod
    def valider_groupe(cls, valeur):
        return _verifier_format(valeur, NOM_GROUPE, "doit commencer par une lettre (minuscules, chiffres, _)")


class ServeurPublic(ServeurBase):
    id: int
    etiquettes: list[str]
    interfaces: list[InterfaceReseau] = []

    @field_validator("interfaces", mode="before")
    @classmethod
    def interfaces_par_defaut(cls, valeur):
        return valeur or []

    derniere_verification: datetime | None
    joignable: bool | None
    cree_le: datetime
    modifie_le: datetime


class PageServeurs(SQLModel):
    total: int
    elements: list[ServeurPublic]


# ---------- Journal ----------


class Evenement(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    date: datetime = Field(default_factory=maintenant, index=True)
    auteur: str
    action: str
    cible: str
