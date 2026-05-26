"""
MetricRepository — «boundary»
Responsabilidade única: persistir e consultar Metrics no banco de dados.
Isola completamente o acesso ao TimescaleDB do restante do sistema.

GRASP — boundary: única classe que "toca" a tabela metrics.
SOLID — D: MetricCollector depende desta abstração, não de SQLAlchemy diretamente.

Correções em relação à versão anterior:
  - Tráfego agora calculado como req/min (COUNT / window_minutes) — alinhado ao slide
  - Saturação calculada via tendência de latência (REGR_SLOPE) + taxa de timeouts
"""
from sqlalchemy.orm import Session
from sqlalchemy import text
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

        Golden Signals calculados:
          - Latência:    percentil 95 das latências medidas (ms)
          - Tráfego:     COUNT(requests) / since_minutes  →  req/min
          - Erros:       COUNT(is_error) / COUNT(total) × 100  →  %
          - Saturação:   tendência de crescimento da latência (REGR_SLOPE)
                         + taxa de timeouts — proxy conforme slide
          - Disponibilidade: COUNT(não-erro) / COUNT(total) × 100  →  %
        """
        row = db.execute(text("""
            SELECT
                -- Latência: percentil 95
                COALESCE(
                    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_ms),
                    0
                )                                                               AS latency_p95,

                -- Tráfego: req/min = total / janela em minutos
                COALESCE(
                    COUNT(id)::float / NULLIF(:mins, 0),
                    0
                )                                                               AS traffic_per_min,

                -- Erros: % de requisições com falha
                COALESCE(
                    SUM(CASE WHEN is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(id), 0) * 100,
                    0
                )                                                               AS error_rate,

                -- Disponibilidade: % de requisições sem falha
                COALESCE(
                    SUM(CASE WHEN NOT is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(id), 0) * 100,
                    0
                )                                                               AS availability,

                -- Saturação: tendência de crescimento da latência
                --   REGR_SLOPE > 0  → latência crescendo (saturando)
                --   + taxa de timeouts como reforço do sinal
                COALESCE(
                    GREATEST(
                        REGR_SLOPE(latency_ms, EXTRACT(EPOCH FROM time)),
                        0
                    ) +
                    SUM(CASE WHEN is_timeout THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(id), 0) * 100,
                    0
                )                                                               AS saturation,

                COUNT(id)                                                       AS total

            FROM metrics
            WHERE endpoint_id = :eid
              AND time >= now() - (:mins || ' minutes')::interval
        """), {"eid": endpoint_id, "mins": since_minutes}).fetchone()

        if not row or not row[5]:
            return {
                "latency_p95":     0.0,
                "traffic_per_min": 0.0,
                "error_rate":      0.0,
                "availability":    0.0,
                "saturation":      0.0,
                "total":           0,
            }

        return {
            "latency_p95":     float(row[0] or 0),
            "traffic_per_min": float(row[1] or 0),
            "error_rate":      float(row[2] or 0),
            "availability":    float(row[3] or 0),
            "saturation":      float(row[4] or 0),
            "total":           int(row[5]   or 0),
        }
