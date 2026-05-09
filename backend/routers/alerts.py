from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from pydantic import BaseModel
from typing import Optional
from models.database import get_db
from models.alert import Alert
from datetime import datetime, timezone

router = APIRouter()


class AlertAction(BaseModel):
    user: str


def _to_dict(a: Alert) -> dict:
    mttr = None
    if a.resolved_at and a.created_at:
        mttr = int((a.resolved_at - a.created_at).total_seconds() / 60)

    return {
        "id":                   a.id,
        "service_id":           a.service_id,
        "caused_by_api_id":     a.caused_by_api_id,
        "type":                 a.type,
        "severity":             a.severity,
        "status":               a.status,
        "message":              a.message,
        "violated_signal":      a.violated_signal,
        "service_availability": a.service_availability,
        "service_latency_p95":  a.service_latency_p95,
        "service_error_rate":   a.service_error_rate,
        "sla_target":           a.sla_target,
        "created_at":           a.created_at.isoformat() if a.created_at else None,
        "acknowledged_at":      a.acknowledged_at.isoformat() if a.acknowledged_at else None,
        "acknowledged_by":      a.acknowledged_by,
        "resolved_at":          a.resolved_at.isoformat() if a.resolved_at else None,
        "resolved_by":          a.resolved_by,
        "mttr_minutes":         mttr,
    }


@router.get("/")
def list_alerts(
    service_id: Optional[str] = None,
    status:     Optional[str] = None,
    severity:   Optional[str] = None,
    limit:      int = Query(default=50, le=200),
    db: Session = Depends(get_db),
):
    q = db.query(Alert).order_by(desc(Alert.created_at))
    if service_id: q = q.filter(Alert.service_id == service_id)
    if status:     q = q.filter(Alert.status     == status.upper())
    if severity:   q = q.filter(Alert.severity   == severity.upper())
    return [_to_dict(a) for a in q.limit(limit).all()]


@router.get("/{alert_id}")
def get_alert(alert_id: str, db: Session = Depends(get_db)):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(404, "Alerta não encontrado")
    return _to_dict(a)


@router.post("/{alert_id}/acknowledge")
def acknowledge(alert_id: str, body: AlertAction, db: Session = Depends(get_db)):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(404, "Alerta não encontrado")
    if a.status != "ACTIVE":
        raise HTTPException(400, f"Alerta está {a.status}, não pode fazer acknowledge")

    a.status          = "ACKNOWLEDGED"
    a.acknowledged_by = body.user
    a.acknowledged_at = datetime.now(timezone.utc)
    db.commit()
    return _to_dict(a)


@router.post("/{alert_id}/resolve")
def resolve(alert_id: str, body: AlertAction, db: Session = Depends(get_db)):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(404, "Alerta não encontrado")
    if a.status == "RESOLVED":
        raise HTTPException(400, "Alerta já está RESOLVED")

    a.status      = "RESOLVED"
    a.resolved_by = body.user
    a.resolved_at = datetime.now(timezone.utc)
    db.commit()
    return {**_to_dict(a), "message": f"MTTR: {_to_dict(a)['mttr_minutes']} minutos"}


@router.post("/{alert_id}/reopen")
def reopen(alert_id: str, db: Session = Depends(get_db)):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(404, "Alerta não encontrado")
    if a.status != "ACKNOWLEDGED":
        raise HTTPException(400, "Só alertas ACKNOWLEDGED podem ser reabertos")

    a.status          = "ACTIVE"
    a.acknowledged_at = None
    a.acknowledged_by = None
    db.commit()
    return _to_dict(a)