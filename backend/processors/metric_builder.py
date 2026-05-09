"""
MetricBuilder — «processor»
Responsabilidade única: transformar um HTTPResponse bruto nos
4 Golden Signals e construir um objeto Metric pronto para persistência.

SOLID — S: não faz HTTP, não persiste, não coordena fluxo.
GRASP — processor: recebe dados, processa, devolve resultado.
                    Chamado por MetricCollector após o HTTPRequestor.
"""
from boundaries.http_requestor import HTTPResponse
from models.metric import Metric


class MetricBuilder:
    """
    Extrai os 4 Golden Signals de um HTTPResponse e constrói um Metric.

    Golden Signals (Google SRE Book):
        - Latency:    latency_ms
        - Traffic:    request_count (sempre 1 por coleta)
        - Errors:     is_error, status_code, error_message
        - Saturation: payload_size (proxy de consumo de banda)
    """

    def build(self, response: HTTPResponse) -> Metric:
        """
        Constrói um Metric a partir de um HTTPResponse bruto.
        Não conhece banco de dados nem httpx.
        """
        return Metric(
            endpoint_id   = response.endpoint_id,
            time          = response.collected_at,
            latency_ms    = response.latency_ms,
            request_count = 1,
            status_code   = response.status_code,
            is_error      = response.is_error,
            is_timeout    = response.is_timeout,
            error_message = response.error_message,
            payload_size  = response.payload_size,
        )
