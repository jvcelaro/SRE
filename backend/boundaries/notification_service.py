"""
NotificationService — «boundary»
Responsabilidade única: enviar notificações para canais externos
(Slack, email, webhook). Não conhece regras de SLO nem alertas.

GRASP — boundary:
    É a única classe que "toca" sistemas de notificação externos.
    AlertManager chama esta classe após decidir que um alerta
    deve ser disparado — AlertManager não sabe como notificar.
"""
import os
import logging
import requests
from models.alert import Alert
from models.service import Service

logger = logging.getLogger(__name__)


class NotificationService:
    """
    Envia notificações sobre alertas para canais externos.
    Atualmente suporta Slack via webhook. Extensível para email,
    PagerDuty, etc. sem modificar AlertManager (Open/Closed).
    """

    def __init__(self, slack_webhook_url: str | None = None):
        self._slack_url = slack_webhook_url or os.getenv("SLACK_WEBHOOK_URL")

    def notify_alert(self, service: Service, alert: Alert) -> None:
        """
        Dispara notificação para todos os canais configurados.
        Falhas de notificação são logadas mas não propagadas —
        o alerta já foi persistido no banco.
        """
        self._notify_slack(service, alert)

    def _notify_slack(self, service: Service, alert: Alert) -> None:
        if not self._slack_url:
            return

        icon = "🔴" if alert.severity == "CRITICAL" else "🟡"
        message = (
            f"{icon} *[{alert.severity}] {service.name}* violou SLO\n"
            f"Signal: `{alert.violated_signal}`\n"
            f"Availability: `{alert.service_availability:.1f}%`\n"
            f"Alerta ID: `{alert.id}`"
        )

        try:
            requests.post(self._slack_url, json={"text": message}, timeout=5)
            logger.info(f"Slack notificado para alerta {alert.id}")
        except Exception as exc:
            logger.error(f"Falha ao notificar Slack (alerta {alert.id}): {exc}")
