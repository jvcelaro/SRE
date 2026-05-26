"""
ServiceFactory — «factory»
Responsabilidade única: construir os objetos Service e SLO
a partir do payload validado recebido do router.

GRASP — Creator: ServiceFactory tem os dados necessários para
         construir Service e SLO — portanto é responsável por criá-los.
SOLID — S: só constrói objetos, não persiste, não valida regra de negócio.
"""
from models.service import Service
from models.slo import SLO
from dataclasses import dataclass
from typing import Optional


@dataclass
class ServiceAggregate:
    """Agregado retornado pela Factory: Service + SLO prontos para persistência."""
    service: Service
    slo: Optional[SLO]


class ServiceFactory:
    """
    Constrói o agregado Service + SLO.
    Não acessa banco de dados, não faz HTTP, não valida regras de negócio.
    Recebe apenas dados já validados pelo router.
    """

    def build(
        self,
        name: str,
        description: Optional[str],
        owner: str,
        sla_availability: float,
        sla_latency_p95: float,
        sla_error_rate: float,
        slo_availability: float,
        slo_latency_p95: float,
        slo_error_rate: float,
        slo_window_minutes: int = 15,
    ) -> ServiceAggregate:
        """
        Constrói Service e SLO como objetos de domínio prontos para persistência.
        Retorna um ServiceAggregate contendo os dois objetos.
        """
        service = Service(
            name=name,
            description=description,
            owner=owner,
            sla_availability=sla_availability,
            sla_latency_p95=sla_latency_p95,
            sla_error_rate=sla_error_rate,
            slo_availability=slo_availability,
            slo_latency_p95=slo_latency_p95,
            slo_error_rate=slo_error_rate,
        )

        slo = SLO(
            target_availability=slo_availability,
            target_latency_p95=slo_latency_p95,
            target_error_rate=slo_error_rate,
            window_minutes=slo_window_minutes,
        )
        # Associação feita via objeto — ServiceRepository atribui service_id no flush
        slo.service = service

        return ServiceAggregate(service=service, slo=slo)
