import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session

from app.config import settings
from app.database import creer_tables, engine
from app.demo import initialiser
from app.routes import auth, inventaire, serveurs, tableau


@asynccontextmanager
async def lifespan(_: FastAPI):
    creer_tables()
    with Session(engine) as session:
        initialiser(session, avec_serveurs=os.getenv("DONNEES_DEMO", "1") == "1")
    yield


app = FastAPI(
    title="ParcOps API",
    description="Gestion d'un parc de serveurs et inventaire dynamique pour Ansible.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, serveurs, tableau, inventaire):
    app.include_router(module.router)


@app.get("/api/sante", tags=["Santé"])
def sante() -> dict[str, str]:
    return {"statut": "ok"}
