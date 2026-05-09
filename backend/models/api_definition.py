"""
APIDefinition — «entity»
Responsabilidade única: representar a identidade/catálogo de uma API externa.
Responde à pergunta "o que é esta API?", não "como monitorá-la".

Separação de SOLID — S:
    Antes, a classe API acumulava identidade + configuração de coleta +
    participação em serviços + rastreamento de métricas.
    Agora APIDefinition cuida exclusivamente do catálogo.
"""
from sqlalchemy import Column, String, DateTime, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class APIDefinition(Base):
    """
    Catálogo de APIs externas monitoradas pelo SREye.
    Armazena apenas informações de identidade e documentação —
    nunca configuração de coleta (isso é responsabilidade de APIEndpoint).
    """
    __tablename__ = "api_definitions"

    id               = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name             = Column(String(200), nullable=False)
    description      = Column(String(500))
    provider         = Column(String(200))          # ex: "Auth0", "Stripe", "SendGrid"
    category         = Column(String(100))          # ex: "auth", "payment", "notification"
    base_url         = Column(String(2000))
    documentation_url = Column(String(2000))
    owner            = Column(String(200))
    created_at       = Column(DateTime(timezone=True), server_default=func.now())
    updated_at       = Column(DateTime(timezone=True), onupdate=func.now())

    # Uma definição pode ter múltiplos endpoints monitorados
    endpoints        = relationship(
        "APIEndpoint",
        back_populates="definition",
        cascade="all, delete-orphan",
    )
