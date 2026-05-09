"""
Alert — «entity»
Responsabilidade única: registrar um evento de violação de SLO,
incluindo causa raiz e ciclo de vida (ACTIVE → ACKNOWLEDGED → RESOLVED).
"""
from sqlalchemy import Column, String, Float, Boolean, DateTime, Text, ForeignKey, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class Alert(Base):
    __tablename__ = "alerts"

    id                    = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    service_id            = Column(String, ForeignKey("services.id",      ondelete="CASCADE"), nullable=False, index=True)
    caused_by_endpoint_id = Column(String, ForeignKey("api_endpoints.id", ondelete="SET NULL"), nullable=True)

    type             = Column(String(50),  nullable=False)
    severity         = Column(String(20),  nullable=False)
    status           = Column(String(20),  nullable=False, default="ACTIVE")
    message          = Column(Text,        nullable=False)
    violated_signal  = Column(String(100))

    # Snapshot dos valores no momento do alerta
    service_availability = Column(Float)
    service_latency_p95  = Column(Float)
    service_error_rate   = Column(Float)
    sla_target           = Column(Float)

    created_at       = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    acknowledged_at  = Column(DateTime(timezone=True))
    acknowledged_by  = Column(String(200))
    resolved_at      = Column(DateTime(timezone=True))
    resolved_by      = Column(String(200))

    service            = relationship("Service",     back_populates="alerts")
    caused_by_endpoint = relationship("APIEndpoint")
