"""
Router de Services — gerencia serviços e seus endpoints monitorados.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, field_validator
from typing import Optional, List
from models.database import get_db
from models.service import Service, ServiceEndpoint
from models.api_endpoint import APIEndpoint
from models.slo import SLO

router = APIRouter()


class SLOSchema(BaseModel):
    target_availability: float
    target_latency_p95:  float
    target_error_rate:   float
    window_minutes:      int = 15


class ServiceEndpointSchema(BaseModel):
    endpoint_id:      str
    weight:           float
    is_critical:      bool = False
    role_description: Optional[str] = None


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
    endpoints:        List[ServiceEndpointSchema] = []
    slo:              Optional[SLOSchema] = None

    @field_validator("slo_availability")
    @classmethod
    def slo_more_strict(cls, v, info):
        sla = info.data.get("sla_availability")
        if sla and v < sla:
            raise ValueError("slo_availability deve ser >= sla_availability")
        return v


class ServiceUpdate(BaseModel):
    name:             Optional[str] = None
    description:      Optional[str] = None
    owner:            Optional[str] = None
    sla_availability: Optional[float] = None
    sla_latency_p95:  Optional[float] = None
    sla_error_rate:   Optional[float] = None
    slo_availability: Optional[float] = None
    slo_latency_p95:  Optional[float] = None
    slo_error_rate:   Optional[float] = None
    enabled:          Optional[bool] = None


def _service_to_dict(s: Service) -> dict:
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


@router.get("/")
def list_services(db: Session = Depends(get_db)):
    services = db.query(Service).order_by(Service.name).all()
    return [_service_to_dict(s) for s in services]


@router.get("/{service_id}")
def get_service(service_id: str, db: Session = Depends(get_db)):
    s = db.query(Service).filter(Service.id == service_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    return _service_to_dict(s)


@router.post("/", status_code=201)
def create_service(body: ServiceCreate, db: Session = Depends(get_db)):
    service = Service(
        name=body.name, description=body.description, owner=body.owner,
        sla_availability=body.sla_availability, sla_latency_p95=body.sla_latency_p95,
        sla_error_rate=body.sla_error_rate,
        slo_availability=body.slo_availability, slo_latency_p95=body.slo_latency_p95,
        slo_error_rate=body.slo_error_rate,
    )
    db.add(service)
    db.flush()

    for ep_data in body.endpoints:
        ep = db.query(APIEndpoint).filter(APIEndpoint.id == ep_data.endpoint_id).first()
        if not ep:
            db.rollback()
            raise HTTPException(status_code=404, detail=f"APIEndpoint {ep_data.endpoint_id} não encontrado")
        db.add(ServiceEndpoint(
            service_id=service.id, endpoint_id=ep_data.endpoint_id,
            weight=ep_data.weight, is_critical=ep_data.is_critical,
            role_description=ep_data.role_description,
        ))

    if body.slo:
        db.add(SLO(
            service_id=service.id,
            target_availability=body.slo.target_availability,
            target_latency_p95=body.slo.target_latency_p95,
            target_error_rate=body.slo.target_error_rate,
            window_minutes=body.slo.window_minutes,
        ))

    db.commit()
    db.refresh(service)
    return _service_to_dict(service)


@router.patch("/{service_id}")
def update_service(service_id: str, body: ServiceUpdate, db: Session = Depends(get_db)):
    s = db.query(Service).filter(Service.id == service_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(s, field, value)
    db.commit()
    db.refresh(s)
    return _service_to_dict(s)


@router.delete("/{service_id}", status_code=204)
def delete_service(service_id: str, db: Session = Depends(get_db)):
    s = db.query(Service).filter(Service.id == service_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    db.delete(s)
    db.commit()
