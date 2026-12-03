import asyncio
import json
import time
from collections.abc import AsyncIterator, Callable
from contextlib import AbstractContextManager
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, func, or_, select

from app.database import engine
from app.journal import journaliser
from app.models import (
    Environnement,
    PageServeurs,
    Serveur,
    ServeurCreation,
    ServeurModification,
    ServeurPublic,
    Statut,
    maintenant,
)
from app.security import AdminDep, SessionDep, UtilisateurDep

router = APIRouter(prefix="/api/serveurs", tags=["Serveurs"])


def _charger(session: SessionDep, serveur_id: int) -> Serveur:
    serveur = session.get(Serveur, serveur_id)
    if serveur is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Serveur introuvable")
    return serveur


def _enregistrer(session: SessionDep, serveur: Serveur) -> None:
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, f"Un serveur nommé « {serveur.nom} » existe déjà") from None
    session.refresh(serveur)


ColonneTri = Literal["nom", "adresse_ip", "systeme", "environnement", "groupe", "statut", "modifie_le"]


def _filtrer(
    recherche: str | None = None,
    environnement: Environnement | None = None,
    statut: Statut | None = None,
    groupe: str | None = None,
):
    filtre = select(Serveur)
    if recherche:
        motif = f"%{recherche.lower()}%"
        filtre = filtre.where(
            or_(col(Serveur.nom).ilike(motif), col(Serveur.adresse_ip).ilike(motif), col(Serveur.systeme).ilike(motif))
        )
    if environnement:
        filtre = filtre.where(Serveur.environnement == environnement)
    if statut:
        filtre = filtre.where(Serveur.statut == statut)
    if groupe:
        filtre = filtre.where(Serveur.groupe == groupe)
    return filtre


FiltreDep = Annotated[object, Depends(_filtrer)]


@router.get("", response_model=PageServeurs)
def lister(
    session: SessionDep,
    _: UtilisateurDep,
    filtre: FiltreDep,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
    tri: ColonneTri = "nom",
    ordre: Literal["asc", "desc"] = "asc",
) -> PageServeurs:
    colonne = col(getattr(Serveur, tri))
    ordres = [colonne.desc() if ordre == "desc" else colonne.asc(), col(Serveur.nom).asc()]
    total = session.exec(select(func.count()).select_from(filtre.subquery())).one()
    elements = session.exec(filtre.order_by(*ordres).offset((page - 1) * taille).limit(taille)).all()
    return PageServeurs(total=total, elements=[ServeurPublic.model_validate(s, from_attributes=True) for s in elements])


@router.get("/{serveur_id}", response_model=ServeurPublic)
def detail(session: SessionDep, _: UtilisateurDep, serveur_id: int) -> Serveur:
    return _charger(session, serveur_id)


@router.post("", response_model=ServeurPublic, status_code=status.HTTP_201_CREATED)
def creer(session: SessionDep, admin: AdminDep, donnees: ServeurCreation) -> Serveur:
    serveur = Serveur.model_validate(donnees.model_dump())
    session.add(serveur)
    journaliser(session, admin.email, "création", serveur.nom)
    _enregistrer(session, serveur)
    return serveur


@router.patch("/{serveur_id}", response_model=ServeurPublic)
def modifier(session: SessionDep, admin: AdminDep, serveur_id: int, donnees: ServeurModification) -> Serveur:
    serveur = _charger(session, serveur_id)
    serveur.sqlmodel_update(donnees.model_dump(exclude_unset=True))
    serveur.modifie_le = maintenant()
    session.add(serveur)
    journaliser(session, admin.email, "modification", serveur.nom)
    _enregistrer(session, serveur)
    return serveur


@router.delete("/{serveur_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer(session: SessionDep, admin: AdminDep, serveur_id: int) -> Response:
    serveur = _charger(session, serveur_id)
    session.delete(serveur)
    journaliser(session, admin.email, "suppression", serveur.nom)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


async def port_ouvert(hote: str, port: int, delai: float = 2.0) -> bool:
    try:
        _, ecrivain = await asyncio.wait_for(asyncio.open_connection(hote, port), timeout=delai)
    except (OSError, TimeoutError):
        return False
    ecrivain.close()
    return True


@router.post("/{serveur_id}/verifier", response_model=ServeurPublic)
async def verifier_connexion(session: SessionDep, utilisateur: UtilisateurDep, serveur_id: int) -> Serveur:
    """Teste si le port SSH du serveur répond (connexion TCP, délai 2 s)."""
    serveur = _charger(session, serveur_id)
    serveur.joignable = await port_ouvert(serveur.adresse_ip, serveur.port_ssh)
    serveur.derniere_verification = maintenant()
    session.add(serveur)
    etat = "joignable" if serveur.joignable else "injoignable"
    journaliser(session, utilisateur.email, f"vérification SSH ({etat})", serveur.nom)
    session.commit()
    session.refresh(serveur)
    return serveur


# ---------- Vérification d'un groupe de serveurs, résultats diffusés en direct ----------

FabriqueSession = Callable[[], AbstractContextManager[Session]]


def get_fabrique_session() -> FabriqueSession:
    """Le flux continue après la fin de la requête : il ouvre ses propres sessions."""
    return lambda: Session(engine)


def _evenement(nom: str, donnees: dict) -> str:
    return f"event: {nom}\ndata: {json.dumps(donnees, default=str)}\n\n"


@router.post("/verifications")
async def verifier_groupe(
    session: SessionDep,
    utilisateur: UtilisateurDep,
    filtre: FiltreDep,
    fabrique: Annotated[FabriqueSession, Depends(get_fabrique_session)],
) -> StreamingResponse:
    """Teste le SSH de tous les serveurs filtrés, en parallèle (Server-Sent Events).

    Événements : `debut` {total}, puis un `resultat` par serveur dès qu'il répond, puis `fin`.
    """
    cibles = [(s.id, s.nom, s.adresse_ip, s.port_ssh) for s in session.exec(filtre.order_by(Serveur.nom)).all()]
    auteur = utilisateur.email
    limite = asyncio.Semaphore(20)

    async def tester(cible: tuple[int, str, str, int]) -> tuple[tuple[int, str, str, int], bool, int]:
        async with limite:
            debut = time.perf_counter()
            joignable = await port_ouvert(cible[2], cible[3])
            return cible, joignable, round((time.perf_counter() - debut) * 1000)

    async def flux() -> AsyncIterator[str]:
        yield _evenement("debut", {"total": len(cibles)})
        joignables = 0
        for tache in asyncio.as_completed([tester(c) for c in cibles]):
            (serveur_id, nom, _, _), joignable, duree_ms = await tache
            joignables += joignable
            horodatage = maintenant()
            with fabrique() as ecriture:
                serveur = ecriture.get(Serveur, serveur_id)
                if serveur is not None:
                    serveur.joignable = joignable
                    serveur.derniere_verification = horodatage
                    ecriture.add(serveur)
                    ecriture.commit()
            yield _evenement(
                "resultat",
                {
                    "id": serveur_id,
                    "nom": nom,
                    "joignable": joignable,
                    "duree_ms": duree_ms,
                    "derniere_verification": horodatage.isoformat(),
                },
            )
        with fabrique() as ecriture:
            journaliser(ecriture, auteur, f"vérification SSH de {len(cibles)} serveur(s)", f"{joignables} joignable(s)")
            ecriture.commit()
        yield _evenement("fin", {"total": len(cibles), "joignables": joignables})

    # X-Accel-Buffering : demande à Nginx de transmettre chaque événement sans attendre.
    entetes = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    return StreamingResponse(flux(), media_type="text/event-stream", headers=entetes)
