"""Mots de passe, jetons JWT et dépendances d'authentification."""

from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash
from pwdlib.hashers.bcrypt import BcryptHasher
from sqlmodel import Session

from app.config import settings
from app.database import get_session
from app.models import Role, Utilisateur

_hasheur = PasswordHash((BcryptHasher(),))
_oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/connexion", auto_error=False)

SessionDep = Annotated[Session, Depends(get_session)]


def hasher(mot_de_passe: str) -> str:
    return _hasheur.hash(mot_de_passe)


def verifier(mot_de_passe: str, hash_: str) -> bool:
    return _hasheur.verify(mot_de_passe, hash_)


def creer_jeton(utilisateur: Utilisateur) -> str:
    expiration = datetime.now(UTC) + timedelta(minutes=settings.jwt_duree_minutes)
    charge = {"sub": str(utilisateur.id), "role": utilisateur.role.value, "exp": expiration}
    return jwt.encode(charge, settings.jwt_secret, algorithm=settings.jwt_algorithm)


_non_authentifie = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Authentification requise",
    headers={"WWW-Authenticate": "Bearer"},
)


def utilisateur_courant(session: SessionDep, jeton: Annotated[str | None, Depends(_oauth2)]) -> Utilisateur:
    if not jeton:
        raise _non_authentifie
    try:
        charge = jwt.decode(jeton, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        raise _non_authentifie from None
    utilisateur = session.get(Utilisateur, int(charge["sub"]))
    if utilisateur is None:
        raise _non_authentifie
    return utilisateur


UtilisateurDep = Annotated[Utilisateur, Depends(utilisateur_courant)]


def admin_requis(utilisateur: UtilisateurDep) -> Utilisateur:
    if utilisateur.role != Role.admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Réservé aux administrateurs")
    return utilisateur


AdminDep = Annotated[Utilisateur, Depends(admin_requis)]


def acces_inventaire(
    session: SessionDep,
    jeton: Annotated[str | None, Depends(_oauth2)],
    x_inventaire_token: Annotated[str | None, Header()] = None,
) -> None:
    """L'inventaire Ansible accepte un jeton dédié ou un utilisateur connecté."""
    if settings.inventaire_token and x_inventaire_token == settings.inventaire_token:
        return
    utilisateur_courant(session, jeton)
