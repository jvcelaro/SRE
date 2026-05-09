"""
HTTPRequestor — «boundary»
Responsabilidade única: executar uma requisição HTTP e retornar
um HTTPResponse bruto, sem nenhum conhecimento de métricas ou Golden Signals.

SOLID — D (Dependency Inversion):
    MetricCollector depende desta abstração, não de httpx diretamente.
    Para substituir o cliente HTTP ou mockar em testes, basta trocar
    esta classe — nenhum outro módulo precisa ser alterado.

GRASP — boundary:
    É a única classe que "toca" a rede. Toda comunicação HTTP
    com APIs externas passa por aqui.
"""
import time
import httpx
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional


@dataclass(frozen=True)
class HTTPResponse:
    """
    Resultado bruto de uma requisição HTTP.
    Transporta exatamente o que o boundary coletou — sem interpretação
    de negócio (isso é responsabilidade do MetricBuilder).
    """
    endpoint_id:  str
    collected_at: datetime
    latency_ms:   float
    status_code:  int
    payload_size: int
    is_timeout:   bool
    error_message: Optional[str]

    @property
    def is_error(self) -> bool:
        return self.status_code == 0 or self.status_code >= 400


class HTTPRequestor:
    """
    Boundary responsável por executar requisições HTTP.
    Não conhece métricas, Golden Signals, nem banco de dados.
    """

    def request(
        self,
        endpoint_id: str,
        url: str,
        method: str,
        headers: dict,
        body: Optional[str],
        timeout_seconds: int,
    ) -> HTTPResponse:
        """
        Executa a requisição HTTP e retorna um HTTPResponse.
        Em caso de timeout ou erro de rede, retorna um HTTPResponse
        com status_code=0 e is_timeout/error_message preenchidos.
        """
        t_start = time.monotonic()
        collected_at = datetime.now(timezone.utc)

        try:
            with httpx.Client(timeout=timeout_seconds) as client:
                response = client.request(
                    method=method,
                    url=url,
                    headers=headers or {},
                    content=body,
                )

            latency_ms   = (time.monotonic() - t_start) * 1000
            payload_size = len(response.content)

            return HTTPResponse(
                endpoint_id=endpoint_id,
                collected_at=collected_at,
                latency_ms=round(latency_ms, 2),
                status_code=response.status_code,
                payload_size=payload_size,
                is_timeout=False,
                error_message=None,
            )

        except httpx.TimeoutException:
            latency_ms = (time.monotonic() - t_start) * 1000
            return HTTPResponse(
                endpoint_id=endpoint_id,
                collected_at=collected_at,
                latency_ms=round(latency_ms, 2),
                status_code=0,
                payload_size=0,
                is_timeout=True,
                error_message="Request timeout",
            )

        except Exception as exc:
            latency_ms = (time.monotonic() - t_start) * 1000
            return HTTPResponse(
                endpoint_id=endpoint_id,
                collected_at=collected_at,
                latency_ms=round(latency_ms, 2),
                status_code=0,
                payload_size=0,
                is_timeout=False,
                error_message=str(exc)[:500],
            )
