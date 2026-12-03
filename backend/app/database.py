from collections.abc import Iterator

from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine

from app.config import settings

_connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=_connect_args)

# Colonnes ajoutées après la première version : créées au démarrage si la base est plus ancienne.
# Format : table -> colonne -> (type SQL, valeur à donner aux lignes existantes).
_COLONNES_AJOUTEES = {"serveur": {"interfaces": ("JSON", "'[]'")}}


def creer_tables() -> None:
    SQLModel.metadata.create_all(engine)
    inspecteur = inspect(engine)
    with engine.begin() as connexion:
        for table, colonnes in _COLONNES_AJOUTEES.items():
            existantes = {c["name"] for c in inspecteur.get_columns(table)}
            for nom, (type_sql, valeur) in colonnes.items():
                if nom not in existantes:
                    connexion.execute(text(f"ALTER TABLE {table} ADD COLUMN {nom} {type_sql}"))
                connexion.execute(text(f"UPDATE {table} SET {nom} = {valeur} WHERE {nom} IS NULL"))


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
