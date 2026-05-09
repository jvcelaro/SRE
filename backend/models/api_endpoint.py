"""
APIEndpoint — «entity»
Responsabilidade única: armazenar a configuração de coleta de um endpoint específico.
Responde à pergunta "como monitorar este endpoint?".

Separação de SOLID — S:
    Antes, a classe API misturava identidade (name, provider) com
    configuração de coleta (url, method, headers, interval).
    Agora APIEndpoint cuida exclusivamente da configuração de monitoramento.

Relação com APIDefinition:
    Uma APIDefinition (ex: "Stripe") pode ter N APIEndpoints
    (ex: /charges, /customers, /refunds), cada um com seu próprio
    intervalo e configuração HTTP.
"""
from sqlalchemy import Column, String, Integer, Boolean, DateTime, JSON, Text, ForeignKey, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class APIEndpoint(Base):
    """
    Configuração de monitoramento de um endpoint HTTP específico.
    Contém apenas parâmetros necessários para a coleta — nunca
    informações de identidade/catálogo (isso é APIDefinition).
    """
    __tablename__ = "api_endpoints"

    id                 = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    definition_id      = Column(
        String,
        ForeignKey("api_definitions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Configuração HTTP de coleta
    url                = Column(String(2000), nullable=False)
    method             = Column(String(10),   nullable=False, default="GET")
    headers            = Column(JSON,         default=dict)
    body               = Column(Text)

    # Parâmetros de scheduling e resiliência
    interval_seconds   = Column(Integer,  nullable=False, default=300)
    timeout_seconds    = Column(Integer,  nullable=False, default=30)
    max_retries        = Column(Integer,  nullable=False, default=3)
    enabled            = Column(Boolean,  default=True,  nullable=False)

    created_at         = Column(DateTime(timezone=True), server_default=func.now())
    updated_at         = Column(DateTime(timezone=True), onupdate=func.now())

    # Relações
    definition         = relationship("APIDefinition", back_populates="endpoints")
    service_endpoints  = relationship(
        "ServiceEndpoint",
        back_populates="endpoint",
        cascade="all, delete-orphan",
    )
    metrics            = relationship(
        "Metric",
        back_populates="endpoint",
        cascade="all, delete-orphan",
    )
