"""
Service e ServiceEndpoint — «entity»
Responsabilidade: representar um serviço de negócio e sua composição
de endpoints monitorados, com pesos e criticidade.

SOLID — S: Service só conhece sua identidade e SLA contratual.
           ServiceEndpoint só conhece a associação serviço↔endpoint.
"""
from sqlalchemy import Column, String, Float, Boolean, DateTime, Text, ForeignKey, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class Service(Base):
    """
    Serviço de negócio composto por um ou mais APIEndpoints.
    Armazena identidade do serviço e o SLA contratual com o cliente.
    O SLO de monitoramento fica em uma entidade separada (SLO).
    """
    __tablename__ = "services"

    id               = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name             = Column(String(200), nullable=False, unique=True)
    description      = Column(Text)

    sla_availability = Column(Float, nullable=False)
    sla_latency_p95  = Column(Float, nullable=False)
    sla_error_rate   = Column(Float, nullable=False)

    slo_availability = Column(Float, nullable=False)
    slo_latency_p95  = Column(Float, nullable=False)
    slo_error_rate   = Column(Float, nullable=False)

    owner            = Column(String(200), nullable=False)
    enabled          = Column(Boolean, default=True, nullable=False)
    created_at       = Column(DateTime(timezone=True), server_default=func.now())
    updated_at       = Column(DateTime(timezone=True), onupdate=func.now())

    service_endpoints = relationship(
        "ServiceEndpoint",
        back_populates="service",
        cascade="all, delete-orphan",
    )
    slo    = relationship("SLO",   back_populates="service", uselist=False, cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="service", cascade="all, delete-orphan")


class ServiceEndpoint(Base):
    """
    Associação entre Service e APIEndpoint.
    Define peso e criticidade do endpoint no serviço.
    """
    __tablename__ = "service_endpoints"

    id               = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    service_id       = Column(String, ForeignKey("services.id",      ondelete="CASCADE"), nullable=False)
    endpoint_id      = Column(String, ForeignKey("api_endpoints.id", ondelete="CASCADE"), nullable=False)
    is_critical      = Column(Boolean, default=False, nullable=False)
    weight           = Column(Float,   nullable=False)
    role_description = Column(String(300))

    service  = relationship("Service",     back_populates="service_endpoints")
    endpoint = relationship("APIEndpoint", back_populates="service_endpoints")
