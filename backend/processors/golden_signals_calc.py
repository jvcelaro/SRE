"""
GoldenSignalsCalc — «processor»
Responsabilidade única: calcular a média ponderada dos Golden Signals
de múltiplos endpoints para obter os signals consolidados do serviço.

SOLID — S: só calcula, não verifica SLO, não cria alertas, não persiste.
SOLID — O: para adicionar novos algoritmos de agregação, estende-se
           esta classe ou cria uma nova — sem modificar SLAChecker.
GRASP — processor: recebe dados brutos, aplica algoritmo, retorna resultado.
"""
from dataclasses import dataclass
from typing import List


@dataclass(frozen=True)
class EndpointSignals:
    """Signals de um único endpoint, com seu peso no serviço."""
    endpoint_id:  str
    endpoint_name: str
    weight:       float
    is_critical:  bool
    availability: float   # %
    latency_p95:  float   # ms
    error_rate:   float   # %


@dataclass(frozen=True)
class ServiceSignals:
    """Golden Signals consolidados do serviço (weighted average)."""
    availability:       float   # %
    latency_p95:        float   # ms
    error_rate:         float   # %
    has_critical_fail:  bool


class GoldenSignalsCalc:
    """
    Calcula os Golden Signals do serviço como média ponderada
    dos signals individuais de cada endpoint.

    Endpoints críticos que falham elevam is_critical_fail=True,
    o que o SLOEvaluator pode usar para forçar severity=CRITICAL.
    """

    def calculate(self, endpoint_signals: List[EndpointSignals]) -> ServiceSignals:
        """
        Recebe signals por endpoint e retorna signals consolidados do serviço.
        Não conhece banco de dados, SLO targets, nem objetos de alerta.
        """
        if not endpoint_signals:
            return ServiceSignals(
                availability=0.0,
                latency_p95=0.0,
                error_rate=0.0,
                has_critical_fail=False,
            )

        total_weight     = sum(s.weight for s in endpoint_signals) or 1.0
        w_avail = w_p95 = w_err = 0.0
        has_critical_fail = False

        for s in endpoint_signals:
            normalized = s.weight / total_weight
            w_avail += s.availability * normalized
            w_p95   += s.latency_p95  * normalized
            w_err   += s.error_rate   * normalized

            if s.is_critical and s.availability < 50.0:
                has_critical_fail = True

        # Endpoint crítico com falha puxa availability para zero
        if has_critical_fail:
            w_avail = 0.0

        return ServiceSignals(
            availability=round(w_avail, 4),
            latency_p95=round(w_p95, 4),
            error_rate=round(w_err, 4),
            has_critical_fail=has_critical_fail,
        )
