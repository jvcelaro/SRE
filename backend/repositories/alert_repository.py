"""
AlertRepository — «boundary»
Responsabilidade única: persistir e consultar Alerts no banco de dados.

GRASP — boundary: única classe que "toca" a tabela alerts.
"""
from sqlalchemy.orm import Session
from typing import Optional
from models.alert import Alert


class AlertRepository:
    """Persiste e consulta Alerts. Não conhece SLO nem Golden Signals."""

    def save(self, db: Session, alert: Alert) -> Alert:
        db.add(alert)
        db.commit()
        db.refresh(alert)
        return alert

    def find_active_for_service(
        self,
        db: Session,
        service_id: str,
    ) -> Optional[Alert]:
        """Retorna o alerta ACTIVE de um serviço, se existir."""
        return (
            db.query(Alert)
            .filter(Alert.service_id == service_id, Alert.status == "ACTIVE")
            .first()
        )
