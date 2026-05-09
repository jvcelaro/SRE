"""
SLAChecker — «control» + Celery task entry point
Responsabilidade: orquestrar a verificação de SLO de todos os serviços.
Não calcula signals, não avalia targets, não identifica causa raiz —
delega cada responsabilidade à classe especializada.

SOLID — S: só coordena. Cada passo do fluxo tem sua própria classe.
SOLID — O: para adicionar novo tipo de verificação, cria-se novo processor
           e registra-se no fluxo — sem modificar esta classe.
SOLID — D: depende das abstrações processor/repository/boundary.
GRASP — control: orquestra UC04/05/06 — Verificar SLO.
"""
from celery.utils.log import get_task_logger
from sqlalchemy import text
from datetime import datetime, timezone, timedelta
from workers.celery_app import app
from models.database import SessionLocal
from models.service import Service
from models.alert import Alert
from processors.golden_signals_calc import GoldenSignalsCalc, EndpointSignals
from processors.slo_evaluator import SLOEvaluator
from processors.root_cause_analyzer import RootCauseAnalyzer
from repositories.alert_repository import AlertRepository
from boundaries.notification_service import NotificationService

logger = get_task_logger(__name__)


# ── Celery Task (entry point) ──────────────────────────────────────────────────

@app.task(name="workers.sla_checker.check_all_services")
def check_all_services():
    """Celery task: verifica SLO de todos os serviços habilitados."""
    db = SessionLocal()
    try:
        services = db.query(Service).filter(Service.enabled == True).all()
        logger.info(f"SLA Checker: verificando {len(services)} serviços")

        checker = _build_checker()
        for service in services:
            if not service.slo:
                continue
            try:
                checker.check(db, service)
            except Exception as exc:
                logger.error(f"Erro ao checar {service.name}: {exc}")
    finally:
        db.close()


def _build_checker() -> "SLACheckerService":
    """Composition Root: instancia SLACheckerService com suas dependências."""
    return SLACheckerService(
        signals_calc   = GoldenSignalsCalc(),
        slo_evaluator  = SLOEvaluator(),
        root_cause     = RootCauseAnalyzer(),
        alert_repo     = AlertRepository(),
        notifier       = NotificationService(),
    )


# ── SLACheckerService (control) ────────────────────────────────────────────────

class SLACheckerService:
    """
    Coordena o fluxo de verificação de SLO de um serviço.
    Fluxo:
        1. Busca signals brutos por endpoint no banco (SQL)
        2. GoldenSignalsCalc → signals consolidados do serviço
        3. SLOEvaluator     → avalia violações
        4. RootCauseAnalyzer→ identifica endpoint culpado
        5. AlertRepository  → persiste alerta (se novo)
        6. NotificationService → notifica canais externos
    """

    def __init__(
        self,
        signals_calc:  GoldenSignalsCalc,
        slo_evaluator: SLOEvaluator,
        root_cause:    RootCauseAnalyzer,
        alert_repo:    AlertRepository,
        notifier:      NotificationService,
    ) -> None:
        self._signals_calc  = signals_calc
        self._slo_evaluator = slo_evaluator
        self._root_cause    = root_cause
        self._alert_repo    = alert_repo
        self._notifier      = notifier

    def check(self, db, service: Service) -> None:
        slo   = service.slo
        since = datetime.now(timezone.utc) - timedelta(minutes=slo.window_minutes)

        # 1. Buscar signals brutos por endpoint (responsabilidade do SQL / banco)
        rows = db.execute(text("""
            SELECT
                se.endpoint_id,
                se.weight,
                se.is_critical,
                ad.name                                                                     AS ep_name,
                COUNT(m.id)                                                                 AS total,
                COALESCE(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY m.latency_ms), 0)    AS p95,
                COALESCE(
                    SUM(CASE WHEN m.is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(m.id), 0) * 100, 0)                                     AS error_rate,
                COALESCE(
                    SUM(CASE WHEN NOT m.is_error THEN 1 ELSE 0 END)::float
                    / NULLIF(COUNT(m.id), 0) * 100, 0)                                     AS availability
            FROM service_endpoints se
            JOIN api_endpoints ae ON ae.id = se.endpoint_id
            JOIN api_definitions ad ON ad.id = ae.definition_id
            LEFT JOIN metrics m ON m.endpoint_id = se.endpoint_id AND m.time >= :since
            WHERE se.service_id = :sid
            GROUP BY se.endpoint_id, se.weight, se.is_critical, ad.name
        """), {"sid": service.id, "since": since}).fetchall()

        if not rows:
            return

        endpoint_signals = [
            EndpointSignals(
                endpoint_id=str(r[0]),
                endpoint_name=r[3],
                weight=float(r[1]),
                is_critical=bool(r[2]),
                availability=float(r[7]),
                latency_p95=float(r[5]),
                error_rate=float(r[6]),
            )
            for r in rows
        ]

        # 2. Calcular weighted average (processor)
        service_signals = self._signals_calc.calculate(endpoint_signals)

        # 3. Avaliar violações de SLO (processor)
        evaluation = self._slo_evaluator.evaluate(service_signals, slo)

        if not evaluation.violated:
            logger.info(f"✅ {service.name}: SLO OK (avail={service_signals.availability:.1f}%)")
            return

        # 4. Verificar duplicidade
        existing = self._alert_repo.find_active_for_service(db, service.id)
        if existing:
            logger.info(f"⚠️  {service.name}: alerta ACTIVE já existe")
            return

        # 5. Identificar causa raiz (processor)
        root_cause = self._root_cause.identify(endpoint_signals)

        # 6. Determinar severity
        sla_violated = service_signals.availability < service.sla_availability
        severity = (
            evaluation.severity_override
            or ("CRITICAL" if sla_violated else "WARNING")
        )

        # 7. Montar mensagem
        violations_desc = ", ".join(v.description for v in evaluation.violations)
        sla_buffer      = service_signals.availability - service.sla_availability
        sla_risk        = (
            "CRÍTICO — SLA com cliente JÁ VIOLADO"
            if sla_buffer < 0
            else f"Margem restante antes de violar SLA: {sla_buffer:.2f}%"
        )
        root_desc = (
            f"Causa raiz: {root_cause.endpoint_name} "
            f"({root_cause.availability:.1f}% availability)"
            if root_cause else "Causa raiz: indeterminada"
        )

        message = (
            f'Serviço "{service.name}" violando SLO!\n'
            f"Signals violados: {violations_desc}\n"
            f"{root_desc}\n"
            f"{sla_risk}"
        )

        # 8. Persistir alerta (boundary)
        alert = Alert(
            service_id            = service.id,
            caused_by_endpoint_id = root_cause.endpoint_id if root_cause else None,
            type                  = "SERVICE_SLO_VIOLATION",
            severity              = severity,
            status                = "ACTIVE",
            message               = message,
            violated_signal       = evaluation.violations[0].signal,
            service_availability  = round(service_signals.availability, 2),
            service_latency_p95   = round(service_signals.latency_p95,  2),
            service_error_rate    = round(service_signals.error_rate,    2),
            sla_target            = slo.target_availability,
        )
        self._alert_repo.save(db, alert)
        logger.warning(f"🔴 ALERTA [{severity}]: {service.name} — {violations_desc}")

        # 9. Notificar (boundary)
        self._notifier.notify_alert(service, alert)
