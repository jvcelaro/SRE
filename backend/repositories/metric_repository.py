"""
MetricRepository — «boundary»
Responsabilidade única: persistir e consultar Metrics no banco de dados.
Isola completamente o acesso ao TimescaleDB do restante do sistema.

GRASP — boundary: única classe que "toca" a tabela metrics.
SOLID — D: MetricCollector depende desta abstração, não de SQLAlchemy diretamente.
"""
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import List
from models.metric import Metric


class MetricRepository:
    """Persiste e consulta Metrics. Não conhece Golden Signals nem SLO."""

    def save(self, db: Session, metric: Metric) -> None:
        """Persiste um Metric no banco."""
        db.add(metric)
        db.commit()

    def fetch_endpoint_signals(
        self,
        db: Session,
        endpoint_id: str,
        since_minutes: int,
    ) -> dict:
        """
        Retorna os Golden Signals agregados de um endpoint
        na janela de tempo especificada.
        """
        row = db.execute(text("""
            SELECT
                COUNT(id)                                                              AS total,
                COALESCE(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_ms), 0) AS p95,
                COALESCE(
                    SUM(CASE WHEN is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(id), 0) * 100, 0)                                  AS error_rate,
                COALESCE(
                    SUM(CASE WHEN NOT is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(id), 0) * 100, 0)                                  AS availability
            FROM metrics
            WHERE endpoint_id = :eid
              AND time >= now() - (:mins || ' minutes')::interval
        """), {"eid": endpoint_id, "mins": since_minutes}).fetchone()

        if not row:
            return {"total": 0, "p95": 0.0, "error_rate": 0.0, "availability": 0.0}

        return {
            "total":        row[0] or 0,
            "p95":          float(row[1] or 0),
            "error_rate":   float(row[2] or 0),
            "availability": float(row[3] or 0),
        }
