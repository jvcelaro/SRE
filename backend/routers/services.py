"""
Router de Services — gerencia serviços e seus endpoints monitorados.

Responsabilidade: receber requests HTTP, validar payload, delegar
construção à ServiceFactory e persistência ao ServiceRepository.

GRASP — Controller: orquestra o fluxo sem construir entidades nem acessar banco.
SOLID — S: só coordena — não constrói objetos, não executa queries diretamente.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, field_validator
from typing import Optional, List

from models.database import get_db
from models.service import ServiceEndpoint
from models.api_endpoint import APIEndpoint
from factories.service_factory import ServiceFactory
from repositories.service_repository import ServiceRepository

router = APIRouter()

# ── Schemas ──────────────────────────────────────────────────────────────────

class SLOSchema(BaseModel):
    target_availability: float
    target_latency_p95:  float
    target_error_rate:   float
    window_minutes:      int = 15


class ServiceCreate(BaseModel):
    name:             str
    description:      Optional[str] = None
    owner:            str
    sla_availability: float
    sla_latency_p95:  float
    sla_error_rate:   float
    slo_availability: float
    slo_latency_p95:  float
    slo_error_rate:   float
    slo:              Optional[SLOSchema] = None

    @field_validator("slo_availability")
    @classmethod
    def slo_more_strict(cls, v, info):
        sla = info.data.get("sla_availability")
        if sla and v < sla:
            raise ValueError("slo_availability deve ser >= sla_availability")
        return v


class ServiceUpdate(BaseModel):
    name:             Optional[str]   = None
    description:      Optional[str]   = None
    owner:            Optional[str]   = None
    sla_availability: Optional[float] = None
    sla_latency_p95:  Optional[float] = None
    sla_error_rate:   Optional[float] = None
    slo_availability: Optional[float] = None
    slo_latency_p95:  Optional[float] = None
    slo_error_rate:   Optional[float] = None
    enabled:          Optional[bool]  = None


# ── Serializer ───────────────────────────────────────────────────────────────

def _service_to_dict(s) -> dict:
    return {
        "id":               s.id,
        "name":             s.name,
        "description":      s.description,
        "owner":            s.owner,
        "enabled":          s.enabled,
        "sla_availability": s.sla_availability,
        "sla_latency_p95":  s.sla_latency_p95,
        "sla_error_rate":   s.sla_error_rate,
        "slo_availability": s.slo_availability,
        "slo_latency_p95":  s.slo_latency_p95,
        "slo_error_rate":   s.slo_error_rate,
        "created_at":       s.created_at.isoformat() if s.created_at else None,
        "endpoints": [
            {
                "id":               se.id,
                "endpoint_id":      se.endpoint_id,
                "weight":           se.weight,
                "is_critical":      se.is_critical,
                "role_description": se.role_description,
            }
            for se in s.service_endpoints
        ],
        "slo": {
            "target_availability": s.slo.target_availability,
            "target_latency_p95":  s.slo.target_latency_p95,
            "target_error_rate":   s.slo.target_error_rate,
            "window_minutes":      s.slo.window_minutes,
        } if s.slo else None,
    }


# ── Composition root ─────────────────────────────────────────────────────────

def _get_factory() -> ServiceFactory:
    return ServiceFactory()

def _get_repo() -> ServiceRepository:
    return ServiceRepository()


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/")
def list_services(
    db:   Session           = Depends(get_db),
    repo: ServiceRepository = Depends(_get_repo),
):
    return [_service_to_dict(s) for s in repo.find_all(db)]


@router.get("/{service_id}")
def get_service(
    service_id: str,
    db:   Session           = Depends(get_db),
    repo: ServiceRepository = Depends(_get_repo),
):
    s = repo.find_by_id(db, service_id)
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    return _service_to_dict(s)


@router.post("/", status_code=201)
def create_service(
    body:    ServiceCreate,
    db:      Session           = Depends(get_db),
    factory: ServiceFactory    = Depends(_get_factory),
    repo:    ServiceRepository = Depends(_get_repo),
):
    # Determina parâmetros do SLO — prioriza body.slo se fornecido
    slo_window = body.slo.window_minutes if body.slo else 15

    # 1. Factory constrói os objetos — não acessa banco
    aggregate = factory.build(
        name=body.name,
        description=body.description,
        owner=body.owner,
        sla_availability=body.sla_availability,
        sla_latency_p95=body.sla_latency_p95,
        sla_error_rate=body.sla_error_rate,
        slo_availability=body.slo_availability,
        slo_latency_p95=body.slo_latency_p95,
        slo_error_rate=body.slo_error_rate,
        slo_window_minutes=slo_window,
    )

    # 2. Repository persiste — não conhece lógica de construção
    service = repo.save(db, aggregate.service)
    return _service_to_dict(service)
# ── Schema auxiliar (endpoint association) ───────────────────────────────────

class EndpointAssocSchema(BaseModel):
    endpoint_id:      str
    weight:           float
    is_critical:      bool          = False
    role_description: Optional[str] = None

@router.post("/{service_id}/endpoints", status_code=201)
def add_endpoint(
    service_id: str,
    body: "EndpointAssocSchema",
    db:   Session           = Depends(get_db),
    repo: ServiceRepository = Depends(_get_repo),
):
    """Associa um APIEndpoint a um serviço existente."""
    service = repo.find_by_id(db, service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")

    ep = db.query(APIEndpoint).filter(APIEndpoint.id == body.endpoint_id).first()
    if not ep:
        raise HTTPException(status_code=404, detail=f"APIEndpoint {body.endpoint_id} não encontrado")

    db.add(ServiceEndpoint(
        service_id=service_id,
        endpoint_id=body.endpoint_id,
        weight=body.weight,
        is_critical=body.is_critical,
        role_description=body.role_description,
    ))
    db.commit()
    db.refresh(service)
    return _service_to_dict(service)


@router.patch("/{service_id}")
def update_service(
    service_id: str,
    body: ServiceUpdate,
    db:   Session           = Depends(get_db),
    repo: ServiceRepository = Depends(_get_repo),
):
    s = repo.find_by_id(db, service_id)
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(s, field, value)
    return _service_to_dict(repo.update(db, s))


@router.delete("/{service_id}", status_code=204)
def delete_service(
    service_id: str,
    db:   Session           = Depends(get_db),
    repo: ServiceRepository = Depends(_get_repo),
):
    s = repo.find_by_id(db, service_id)
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    repo.delete(db, s)


