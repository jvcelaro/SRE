"""
MetricCollector — «control» + Celery task entry point
Responsabilidade: coordenar o fluxo de coleta de métricas de um APIEndpoint.

SOLID — S: só coordena. Delega HTTP ao HTTPRequestor (boundary),
           transformação ao MetricBuilder (processor),
           persistência ao MetricRepository (boundary).
SOLID — D: depende de abstrações, não de httpx ou SQLAlchemy diretamente.
GRASP — control: orquestra UC03 — Coletar Métricas.
"""
import logging
from celery.utils.log import get_task_logger
from workers.celery_app import app
from models.database import SessionLocal
from models.api_endpoint import APIEndpoint
from boundaries.http_requestor import HTTPRequestor
from processors.metric_builder import MetricBuilder
from repositories.metric_repository import MetricRepository

logger = get_task_logger(__name__)


# ── Celery Task (entry point) ──────────────────────────────────────────────────

@app.task(
    name="workers.metric_collector.collect_metrics",
    bind=True,
    max_retries=3,
    default_retry_delay=30,
)
def collect_metrics(self, endpoint_id: str):
    """
    Celery task: dispara a coleta de métricas para um APIEndpoint.
    Resolve dependências aqui (Composition Root) e delega ao MetricCollector.
    """
    db = SessionLocal()
    try:
        endpoint = (
            db.query(APIEndpoint)
            .filter(APIEndpoint.id == endpoint_id, APIEndpoint.enabled == True)
            .first()
        )
        if not endpoint:
            logger.warning(f"Endpoint {endpoint_id} não encontrado ou desabilitado")
            return

        collector = _build_collector()
        collector.collect(db, endpoint)

    except Exception as exc:
        logger.error(f"Erro ao coletar endpoint {endpoint_id}: {exc}")
        db.rollback()
        raise self.retry(exc=exc)
    finally:
        db.close()


def _build_collector() -> "MetricCollectorService":
    """Composition Root: instancia MetricCollector com suas dependências."""
    return MetricCollectorService(
        requestor  = HTTPRequestor(),
        builder    = MetricBuilder(),
        repository = MetricRepository(),
    )


# ── MetricCollector (control) ──────────────────────────────────────────────────

class MetricCollectorService:
    """
    Coordena o fluxo de coleta. Não conhece httpx, SQL nem Golden Signals.
    """

    def __init__(self, requestor, builder, repository):
        self._requestor  = requestor
        self._builder    = builder
        self._repository = repository

    def collect(self, db, endpoint: APIEndpoint) -> None:
        logger.info(f"Coletando: {endpoint.definition.name} ({endpoint.url})")

        http_response = self._requestor.request(
            endpoint_id     = endpoint.id,
            url             = endpoint.url,
            method          = endpoint.method,
            headers         = endpoint.headers or {},
            body            = endpoint.body,
            timeout_seconds = endpoint.timeout_seconds,
        )

        metric = self._builder.build(http_response)
        self._repository.save(db, metric)

        logger.info(
            f"{endpoint.definition.name} → {metric.status_code} "
            f"{metric.latency_ms:.0f}ms "
            f"{'ERR' if metric.is_error else 'OK'}"
        )
