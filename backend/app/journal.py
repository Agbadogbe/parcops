from sqlmodel import Session

from app.models import Evenement


def journaliser(session: Session, auteur: str, action: str, cible: str) -> None:
    session.add(Evenement(auteur=auteur, action=action, cible=cible))
