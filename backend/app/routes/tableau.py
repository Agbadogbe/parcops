from typing import Annotated

from fastapi import APIRouter, Query
from sqlmodel import SQLModel, col, func, select

from app.models import Evenement, Serveur
from app.security import SessionDep, UtilisateurDep

router = APIRouter(prefix="/api", tags=["Tableau de bord"])


class Statistiques(SQLModel):
    total: int
    injoignables: int
    par_environnement: dict[str, int]
    par_statut: dict[str, int]
    par_groupe: dict[str, int]
    par_systeme: dict[str, int]


def _compter(session: SessionDep, colonne) -> dict[str, int]:
    lignes = session.exec(select(colonne, func.count()).group_by(colonne).order_by(func.count().desc())).all()
    return {str(getattr(cle, "value", cle)): nombre for cle, nombre in lignes}


@router.get("/statistiques", response_model=Statistiques)
def statistiques(session: SessionDep, _: UtilisateurDep) -> Statistiques:
    return Statistiques(
        total=session.exec(select(func.count()).select_from(Serveur)).one(),
        injoignables=session.exec(select(func.count()).where(Serveur.joignable == False)).one(),  # noqa: E712
        par_environnement=_compter(session, Serveur.environnement),
        par_statut=_compter(session, Serveur.statut),
        par_groupe=_compter(session, Serveur.groupe),
        par_systeme=_compter(session, Serveur.systeme),
    )


@router.get("/journal", response_model=list[Evenement])
def journal(
    session: SessionDep, _: UtilisateurDep, limite: Annotated[int, Query(ge=1, le=200)] = 30
) -> list[Evenement]:
    return list(
        session.exec(
            select(Evenement).order_by(col(Evenement.date).desc(), col(Evenement.id).desc()).limit(limite)
        ).all()
    )
