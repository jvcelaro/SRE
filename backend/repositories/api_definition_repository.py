"""
APIDefinitionRepository — «boundary»
Responsabilidade única: persistir e consultar APIDefinitions no banco.
Isola completamente o acesso à tabela api_definitions do restante do sistema.

GRASP — boundary: única classe que "toca" api_definitions.
SOLID — D: routers e qualquer outra classe dependem desta abstração,
           não de SQLAlchemy diretamente.
"""
from sqlalchemy.orm import Session
from typing import List, Optional
from models.api_definition import APIDefinition


class APIDefinitionRepository:
    """Persiste e consulta APIDefinitions. Não conhece endpoints nem métricas."""

    def find_all(self, db: Session) -> List[APIDefinition]:
        return db.query(APIDefinition).order_by(APIDefinition.name).all()

    def find_by_id(self, db: Session, definition_id: str) -> Optional[APIDefinition]:
        return db.query(APIDefinition).filter(APIDefinition.id == definition_id).first()

    def save(self, db: Session, definition: APIDefinition) -> APIDefinition:
        db.add(definition)
        db.commit()
        db.refresh(definition)
        return definition

    def delete(self, db: Session, definition: APIDefinition) -> None:
        db.delete(definition)
        db.commit()
