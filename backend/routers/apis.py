"""
Router de APIs — gerencia APIDefinitions e seus APIEndpoints.
Responsabilidade: receber requisições HTTP, validar entrada e
delegar persistência aos repositories.

SOLID — S: apenas roteamento e validação de schema HTTP.
           Nenhum acesso direto ao banco aqui — isso é responsabilidade
           dos repositories (boundaries).
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, field_validator
from typing import Optional
from models.database import get_db
from models.api_definition import APIDefinition
from models.api_endpoint import APIEndpoint
from repositories.api_definition_repository import APIDefinitionRepository
from repositories.api_endpoint_repository import APIEndpointRepository
import re

router = APIRouter()

HTTP_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"}


# ── Schemas ───────────────────────────────────────────────────────────────────

class APIDefinitionCreate(BaseModel):
    name:              str
    description:       Optional[str] = None
    provider:          Optional[str] = None
    category:          Optional[str] = None
    base_url:          Optional[str] = None
    documentation_url: Optional[str] = None
    owner:             Optional[str] = None


class APIDefinitionUpdate(BaseModel):
    name:              Optional[str] = None
    description:       Optional[str] = None
    provider:          Optional[str] = None
    category:          Optional[str] = None
    base_url:          Optional[str] = None
    documentation_url: Optional[str] = None
    owner:             Optional[str] = None


class APIEndpointCreate(BaseModel):
    url:              str
    method:           str = "GET"
    headers:          dict = {}
    body:             Optional[str] = None
    interval_seconds: int = 300
    timeout_seconds:  int = 30
    max_retries:      int = 3

    @field_validator("url")
    @classmethod
    def validate_url(cls, v):
        if not re.match(r"^https?://[^\s/$.?#].[^\s]*$", v):
            raise ValueError("URL inválida. Use formato: https://example.com/path")
        return v

    @field_validator("method")
    @classmethod
    def validate_method(cls, v):
        if v.upper() not in HTTP_METHODS:
            raise ValueError(f"Método inválido. Use: {', '.join(HTTP_METHODS)}")
        return v.upper()

    @field_validator("interval_seconds")
    @classmethod
    def validate_interval(cls, v):
        if v < 60:
            raise ValueError("interval_seconds deve ser >= 60")
        return v

    @field_validator("timeout_seconds")
    @classmethod
    def validate_timeout(cls, v):
        if v < 5:
            raise ValueError("timeout_seconds deve ser >= 5")
        return v


class APIEndpointUpdate(BaseModel):
    url:              Optional[str] = None
    method:           Optional[str] = None
    headers:          Optional[dict] = None
    body:             Optional[str] = None
    interval_seconds: Optional[int] = None
    timeout_seconds:  Optional[int] = None
    max_retries:      Optional[int] = None
    enabled:          Optional[bool] = None


# ── Helpers ───────────────────────────────────────────────────────────────────

def _definition_to_dict(d: APIDefinition) -> dict:
    return {
        "id":                d.id,
        "name":              d.name,
        "description":       d.description,
        "provider":          d.provider,
        "category":          d.category,
        "base_url":          d.base_url,
        "documentation_url": d.documentation_url,
        "owner":             d.owner,
        "created_at":        d.created_at.isoformat() if d.created_at else None,
        "endpoints":         [_endpoint_to_dict(e) for e in d.endpoints],
    }


def _endpoint_to_dict(e: APIEndpoint) -> dict:
    return {
        "id":               e.id,
        "definition_id":    e.definition_id,
        "url":              e.url,
        "method":           e.method,
        "headers":          e.headers,
        "body":             e.body,
        "interval_seconds": e.interval_seconds,
        "timeout_seconds":  e.timeout_seconds,
        "max_retries":      e.max_retries,
        "enabled":          e.enabled,
        "created_at":       e.created_at.isoformat() if e.created_at else None,
    }


# ── APIDefinition endpoints ───────────────────────────────────────────────────

@router.get("/")
def list_definitions(db: Session = Depends(get_db)):
    repo = APIDefinitionRepository()
    return [_definition_to_dict(d) for d in repo.find_all(db)]


@router.get("/{definition_id}")
def get_definition(definition_id: str, db: Session = Depends(get_db)):
    repo = APIDefinitionRepository()
    d = repo.find_by_id(db, definition_id)
    if not d:
        raise HTTPException(status_code=404, detail="APIDefinition não encontrada")
    return _definition_to_dict(d)


@router.post("/", status_code=201)
def create_definition(body: APIDefinitionCreate, db: Session = Depends(get_db)):
    repo = APIDefinitionRepository()
    d = repo.save(db, APIDefinition(**body.model_dump()))
    return _definition_to_dict(d)


@router.patch("/{definition_id}")
def update_definition(definition_id: str, body: APIDefinitionUpdate, db: Session = Depends(get_db)):
    repo = APIDefinitionRepository()
    d = repo.find_by_id(db, definition_id)
    if not d:
        raise HTTPException(status_code=404, detail="APIDefinition não encontrada")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(d, field, value)
    d = repo.save(db, d)
    return _definition_to_dict(d)


@router.delete("/{definition_id}", status_code=204)
def delete_definition(definition_id: str, db: Session = Depends(get_db)):
    repo = APIDefinitionRepository()
    d = repo.find_by_id(db, definition_id)
    if not d:
        raise HTTPException(status_code=404, detail="APIDefinition não encontrada")
    repo.delete(db, d)


# ── APIEndpoint endpoints ─────────────────────────────────────────────────────

@router.post("/{definition_id}/endpoints", status_code=201)
def create_endpoint(definition_id: str, body: APIEndpointCreate, db: Session = Depends(get_db)):
    def_repo = APIDefinitionRepository()
    if not def_repo.find_by_id(db, definition_id):
        raise HTTPException(status_code=404, detail="APIDefinition não encontrada")
    ep_repo = APIEndpointRepository()
    ep = ep_repo.save(db, APIEndpoint(definition_id=definition_id, **body.model_dump()))
    return _endpoint_to_dict(ep)


@router.patch("/{definition_id}/endpoints/{endpoint_id}")
def update_endpoint(definition_id: str, endpoint_id: str, body: APIEndpointUpdate, db: Session = Depends(get_db)):
    ep_repo = APIEndpointRepository()
    ep = ep_repo.find_by_id(db, endpoint_id)
    if not ep or ep.definition_id != definition_id:
        raise HTTPException(status_code=404, detail="APIEndpoint não encontrado")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(ep, field, value)
    ep = ep_repo.save(db, ep)
    return _endpoint_to_dict(ep)


@router.delete("/{definition_id}/endpoints/{endpoint_id}", status_code=204)
def delete_endpoint(definition_id: str, endpoint_id: str, db: Session = Depends(get_db)):
    ep_repo = APIEndpointRepository()
    ep = ep_repo.find_by_id(db, endpoint_id)
    if not ep or ep.definition_id != definition_id:
        raise HTTPException(status_code=404, detail="APIEndpoint não encontrado")
    ep_repo.delete(db, ep)


@router.post("/{definition_id}/endpoints/{endpoint_id}/toggle")
def toggle_endpoint(definition_id: str, endpoint_id: str, db: Session = Depends(get_db)):
    ep_repo = APIEndpointRepository()
    ep = ep_repo.find_by_id(db, endpoint_id)
    if not ep or ep.definition_id != definition_id:
        raise HTTPException(status_code=404, detail="APIEndpoint não encontrado")
    ep.enabled = not ep.enabled
    ep_repo.save(db, ep)
    return {"enabled": ep.enabled}