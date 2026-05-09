"""
Scheduler — «control»
Responsabilidade única: verificar periodicamente quais APIEndpoints
precisam de coleta e disparar a task MetricCollector para cada um.

GRASP — control: coordena o agendamento dinâmico baseado em interval_seconds.
"""
import time
from celery.utils.log import get_task_logger
from workers.celery_app import app
from models.database import SessionLocal
from models.api_endpoint import APIEndpoint
from repositories.api_endpoint_repository import APIEndpointRepository

logger = get_task_logger(__name__)


@app.task(name="workers.scheduler.refresh_schedules")
def refresh_schedules():
    """
    Roda a cada 60s via Celery Beat.
    Busca todos os APIEndpoints habilitados e dispara collect_metrics
    para os que estão dentro da janela de coleta.
    """
    now_ts = int(time.time())

    db = SessionLocal()
    try:
        endpoints = (
            db.query(APIEndpoint)
            .filter(APIEndpoint.enabled == True)
            .all()
        )
        dispatched = 0

        for endpoint in endpoints:
            if now_ts % endpoint.interval_seconds < 60:
                app.send_task(
                    "workers.metric_collector.collect_metrics",
                    args=[endpoint.id],
                )
                dispatched += 1

        logger.info(
            f"Scheduler: {len(endpoints)} endpoints, {dispatched} coletas disparadas"
        )

        repo = APIEndpointRepository()
        endpoints = repo.find_enabled(db)

    finally:
        db.close()
