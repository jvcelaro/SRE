"""
ServiceRepository — «boundary»
Responsabilidade única: persistir e consultar Services no banco de dados.
Isola completamente o acesso à tabela services do restante do sistema.

GRASP — boundary: única classe que "toca" as tabelas services, slos.
SOLID — D: routers dependem desta abstração, não de SQLAlchemy diretamente.
"""
from sqlalchemy.orm import Session
from typing import Optional, List
from models.service import Service


class ServiceRepository:
    """Persiste e consulta Services. Não conhece Golden Signals nem SLO targets."""

    def save(self, db: Session, service: Service) -> Service:
        """Persiste um Service (com SLO em cascade) no banco."""
        db.add(service)
        db.commit()
        db.refresh(service)
        return service

    def find_by_id(self, db: Session, service_id: str) -> Optional[Service]:
        """Retorna um Service pelo ID, ou None se não encontrado."""
        return db.query(Service).filter(Service.id == service_id).first()

    def find_all(self, db: Session) -> List[Service]:
        """Retorna todos os Services ordenados por nome."""
        return db.query(Service).order_by(Service.name).all()

    def find_enabled(self, db: Session) -> List[Service]:
        """Retorna apenas Services habilitados — usado pelo SLAChecker."""
        return db.query(Service).filter(Service.enabled == True).all()

    def update(self, db: Session, service: Service) -> Service:
        """Persiste alterações em um Service já existente."""
        db.commit()
        db.refresh(service)
        return service

    def delete(self, db: Session, service: Service) -> None:
        """Remove um Service e seus relacionamentos em cascade."""
        db.delete(service)
        db.commit()
