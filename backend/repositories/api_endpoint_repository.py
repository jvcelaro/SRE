"""
APIEndpointRepository — «boundary»
Responsabilidade única: persistir e consultar APIEndpoints no banco.
Isola o acesso à tabela api_endpoints do restante do sistema.

GRASP — boundary: única classe que "toca" api_endpoints.
SOLID — D: Scheduler e routers dependem desta abstração,
           não de SQLAlchemy diretamente.

Uso principal pelo Scheduler:
    endpoints = repo.find_enabled(db)  →  lista para agendar coletas
"""
from sqlalchemy.orm import Session
from typing import List, Optional
from models.api_endpoint import APIEndpoint


class APIEndpointRepository:
    """Persiste e consulta APIEndpoints. Não conhece métricas nem SLO."""

    def find_enabled(self, db: Session) -> List[APIEndpoint]:
        """Retorna todos os endpoints habilitados — usado pelo Scheduler."""
        return (
            db.query(APIEndpoint)
            .filter(APIEndpoint.enabled == True)
            .all()
        )

    def find_by_id(self, db: Session, endpoint_id: str) -> Optional[APIEndpoint]:
        return db.query(APIEndpoint).filter(APIEndpoint.id == endpoint_id).first()

    def find_by_definition(self, db: Session, definition_id: str) -> List[APIEndpoint]:
        return (
            db.query(APIEndpoint)
            .filter(APIEndpoint.definition_id == definition_id)
            .all()
        )

    def save(self, db: Session, endpoint: APIEndpoint) -> APIEndpoint:
        db.add(endpoint)
        db.commit()
        db.refresh(endpoint)
        return endpoint

    def delete(self, db: Session, endpoint: APIEndpoint) -> None:
        db.delete(endpoint)
        db.commit()
