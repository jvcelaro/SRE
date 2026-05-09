from sqlalchemy import Column, String, Float, Integer, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class SLO(Base):
    """
    SLO — Service Level Objective.
    Objetivo interno de operação, mais restritivo que o SLA contratual.
    É o que o sistema monitora para gerar alertas ANTES de violar o SLA.

    Exemplo:
        SLA com cliente: 99.5%   (contrato)
        SLO monitorado:  99.8%   (alerta aqui)
        Error Budget:    0.3%    (margem de segurança)
    """
    __tablename__ = "slos"

    id         = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    service_id = Column(String, ForeignKey("services.id", ondelete="CASCADE"),
                        nullable=False, unique=True)

    # Targets dos 4 Golden Signals (baseados no SLO, não no SLA)
    target_availability = Column(Float, nullable=False)   # ex: 99.8 (%)
    target_latency_p95  = Column(Float, nullable=False)   # ex: 250.0 (ms)
    target_error_rate   = Column(Float, nullable=False)   # ex: 0.5 (%)
    window_minutes      = Column(Integer, nullable=False, default=15)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    service = relationship("Service", back_populates="slo")