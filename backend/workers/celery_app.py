import os
from celery import Celery
from celery.schedules import crontab

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

app = Celery(
    "sreye",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=[
        "workers.metric_collector",
        "workers.scheduler",
        "workers.sla_checker",
    ],
)

app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="America/Sao_Paulo",
    enable_utc=True,
    worker_prefetch_multiplier=1,
    task_acks_late=True,
    beat_schedule={
        # A cada 60s verifica quais APIs precisam ser coletadas
        "refresh-schedules": {
            "task": "workers.scheduler.refresh_schedules",
            "schedule": 60.0,
        },
        # Sprint 3: verificação de SLA a cada 5 minutos
        "check-sla": {
            "task": "workers.sla_checker.check_all_services",
            "schedule": 300.0,
        },
    },
)