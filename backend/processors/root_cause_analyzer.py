"""
RootCauseAnalyzer — «processor»
Responsabilidade única: identificar qual endpoint é a causa raiz
de uma violação de SLO, a partir dos signals individuais de cada endpoint.

SOLID — S: só analisa causa raiz. Não cria alertas, não notifica.
GRASP — processor: recebe lista de signals, devolve endpoint culpado.

Algoritmo de scoring:
    score = error_rate * 0.7 + (latency_p95 / 1000) * 0.3
    Endpoints críticos têm score multiplicado por 1.5.
    O endpoint com maior score é a causa raiz.
"""
from dataclasses import dataclass
from typing import List, Optional
from processors.golden_signals_calc import EndpointSignals


@dataclass(frozen=True)
class RootCause:
    """Endpoint identificado como causa raiz da violação."""
    endpoint_id:   str
    endpoint_name: str
    score:         float
    availability:  float
    error_rate:    float
    latency_p95:   float


class RootCauseAnalyzer:
    """
    Identifica o endpoint mais provável como causa raiz de uma violação.
    Não conhece SLO targets, não cria alertas, não acessa banco de dados.
    """

    def identify(
        self,
        endpoint_signals: List[EndpointSignals],
    ) -> Optional[RootCause]:
        """
        Retorna o EndpointSignals com maior score de impacto negativo,
        ou None se a lista estiver vazia.
        """
        if not endpoint_signals:
            return None

        best: Optional[RootCause] = None
        best_score = -1.0

        for s in endpoint_signals:
            latency_score = (s.latency_p95 or 0.0) / 1000.0
            error_score   = (s.error_rate   or 0.0) / 100.0
            score = error_score * 0.7 + latency_score * 0.3

            if s.is_critical:
                score *= 1.5

            if score > best_score:
                best_score = score
                best = RootCause(
                    endpoint_id=s.endpoint_id,
                    endpoint_name=s.endpoint_name,
                    score=round(score, 4),
                    availability=s.availability,
                    error_rate=s.error_rate,
                    latency_p95=s.latency_p95,
                )

        return best
