"""Configuration lue dans les variables d'environnement."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./parcops.db")
    jwt_secret: str = os.getenv("JWT_SECRET", "secret-de-dev-a-remplacer-en-production-0123456789")
    jwt_algorithm: str = "HS256"
    jwt_duree_minutes: int = int(os.getenv("JWT_DUREE_MINUTES", "120"))
    admin_email: str = os.getenv("ADMIN_EMAIL", "admin@parcops.local")
    admin_mot_de_passe: str = os.getenv("ADMIN_MOT_DE_PASSE", "admin1234")
    # Jeton lu par l'inventaire dynamique Ansible (lecture seule).
    inventaire_token: str = os.getenv("INVENTAIRE_TOKEN", "")
    cors_origins: tuple[str, ...] = tuple(
        o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:4200").split(",") if o.strip()
    )


settings = Settings()
