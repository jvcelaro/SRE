"""
SLOEvaluator — «processor»
Responsabilidade única: comparar os Golden Signals consolidados do serviço
com os targets do SLO e determinar quais signals foram violados.

SOLID — S: só avalia, não calcula signals, não identifica causa raiz.
SOLID — O: para adicionar novos tipos de verificação (saturation check),
           adiciona-se um método — sem modificar SLAChecker.
GRASP — processor: recebe dados, aplica regras, retorna resultado.
"""
from dataclasses import dataclass, field
from typing import List
from processors.golden_signals_calc import ServiceSignals
from models.slo import SLO


@dataclass(frozen=True)
class SLOViolation:
    """Descreve uma violação de um signal específico do SLO."""
    signal:       str    # "availability" | "latency_p95" | "error_rate"
    actual_value: float
    target_value: float
    description:  str


@dataclass(frozen=True)
class SLOEvaluation:
    """Resultado completo da avaliação do SLO."""
    violated:          bool
    violations:        List[SLOViolation] = field(default_factory=list)
    severity_override: str | None = None   # "CRITICAL" se há critical fail


class SLOEvaluator:
    """
    Avalia se os Golden Signals de um serviço violam os targets do SLO.
    Não sabe como calcular os signals nem como criar alertas.
    """

    def evaluate(
        self,
        signals: ServiceSignals,
        slo: SLO,
    ) -> SLOEvaluation:
        """
        Compara signals com targets do SLO.
        Retorna SLOEvaluation com lista de violações e severity_override
        se houver endpoint crítico com falha.
        """
        violations: List[SLOViolation] = []

        if signals.availability < slo.target_availability:
            violations.append(SLOViolation(
                signal="availability",
                actual_value=signals.availability,
                target_value=slo.target_availability,
                description=(
                    f"availability {signals.availability:.1f}% "
                    f"< SLO {slo.target_availability}%"
                ),
            ))

        if signals.latency_p95 > slo.target_latency_p95:
            violations.append(SLOViolation(
                signal="latency_p95",
                actual_value=signals.latency_p95,
                target_value=slo.target_latency_p95,
                description=(
                    f"latency_p95 {signals.latency_p95:.0f}ms "
                    f"> SLO {slo.target_latency_p95}ms"
                ),
            ))

        if signals.error_rate > slo.target_error_rate:
            violations.append(SLOViolation(
                signal="error_rate",
                actual_value=signals.error_rate,
                target_value=slo.target_error_rate,
                description=(
                    f"error_rate {signals.error_rate:.1f}% "
                    f"> SLO {slo.target_error_rate}%"
                ),
            ))

        severity_override = "CRITICAL" if signals.has_critical_fail else None

        return SLOEvaluation(
            violated=len(violations) > 0,
            violations=violations,
            severity_override=severity_override,
        )
