from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import select

from app.models import Jeton, Utilisateur, UtilisateurPublic
from app.security import SessionDep, UtilisateurDep, creer_jeton, verifier

router = APIRouter(prefix="/api/auth", tags=["Authentification"])


@router.post("/connexion", response_model=Jeton)
def connexion(session: SessionDep, formulaire: Annotated[OAuth2PasswordRequestForm, Depends()]) -> Jeton:
    """Échange email + mot de passe contre un jeton JWT (champ `username` = email)."""
    utilisateur = session.exec(select(Utilisateur).where(Utilisateur.email == formulaire.username.lower())).first()
    if utilisateur is None or not verifier(formulaire.password, utilisateur.mot_de_passe_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email ou mot de passe incorrect")
    return Jeton(
        access_token=creer_jeton(utilisateur),
        utilisateur=UtilisateurPublic.model_validate(utilisateur, from_attributes=True),
    )


@router.get("/moi", response_model=UtilisateurPublic)
def moi(utilisateur: UtilisateurDep) -> Utilisateur:
    return utilisateur
