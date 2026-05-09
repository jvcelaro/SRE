from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from models.database import get_db
from datetime import datetime, timezone, timedelta

router = APIRouter()


@router.get("/api/{api_id}")
def get_api_metrics(
    api_id: str,
    window_minutes: int = Query(default=60, ge=5, le=1440),
    db: Session = Depends(get_db),
):
    """Retorna métricas brutas de uma API na janela de tempo."""
    since = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)

    rows = db.execute(text("""
        SELECT time, latency_ms, status_code, is_error, is_timeout, payload_size
        FROM metrics
        WHERE api_id = :api_id AND time >= :since
        ORDER BY time DESC
        LIMIT 500
    """), {"api_id": api_id, "since": since}).fetchall()

    return [
        {
            "time": r[0].isoformat(),
            "latency_ms": r[1],
            "status_code": r[2],
            "is_error": r[3],
            "is_timeout": r[4],
            "payload_size": r[5],
        }
        for r in rows
    ]


@router.get("/api/{api_id}/golden-signals")
def get_golden_signals(
    api_id: str,
    window_minutes: int = Query(default=15, ge=5, le=1440),
    db: Session = Depends(get_db),
):
    """
    Calcula os 4 Golden Signals de uma API na janela especificada.
    Usa funções nativas do TimescaleDB para percentis.
    """
    since = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)

    row = db.execute(text("""
        SELECT
            COUNT(*)                                                    AS total_requests,
            AVG(latency_ms)                                             AS latency_avg,
            PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY latency_ms)   AS latency_p50,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_ms)   AS latency_p95,
            PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY latency_ms)   AS latency_p99,
            SUM(CASE WHEN is_error THEN 1 ELSE 0 END)::float
                / NULLIF(COUNT(*), 0) * 100                             AS error_rate,
            SUM(CASE WHEN is_timeout THEN 1 ELSE 0 END)::float
                / NULLIF(COUNT(*), 0) * 100                             AS timeout_rate,
            SUM(CASE WHEN NOT is_error THEN 1 ELSE 0 END)::float
                / NULLIF(COUNT(*), 0) * 100                             AS availability,
            AVG(payload_size)                                           AS avg_payload_size,
           COALESCE(COUNT(*) / :window_minutes, 0)                                 AS traffic_rpm
        FROM metrics
        WHERE api_id = :api_id AND time >= :since
    """), {"api_id": api_id, "since": since, "window_minutes": window_minutes}).fetchone()

    if not row or row[0] == 0:
        return {"api_id": api_id, "window_minutes": window_minutes, "data_available": False}

    return {
        "api_id": api_id,
        "window_minutes": window_minutes,
        "data_available": True,
        "total_requests": row[0],
        # Golden Signal 1: Latency
        "latency": {
            "avg_ms": round(row[1] or 0, 2),
            "p50_ms": round(row[2] or 0, 2),
            "p95_ms": round(row[3] or 0, 2),
            "p99_ms": round(row[4] or 0, 2),
        },
        # Golden Signal 2: Traffic
        "traffic": {
            "total_requests": row[0],
            "requests_per_minute": round(row[9] or 0, 2),
        },
        # Golden Signal 3: Errors
        "errors": {
            "error_rate_pct": round(row[5] or 0, 2),
            "timeout_rate_pct": round(row[6] or 0, 2),
            "availability_pct": round(row[7] or 0, 2),
        },
        # Golden Signal 4: Saturation
        "saturation": {
            "avg_payload_bytes": round(row[8] or 0, 0),
        },
    }


@router.get("/service/{service_id}/golden-signals")
def get_service_golden_signals(
    service_id: str,
    window_minutes: int = Query(default=15, ge=5, le=1440),
    db: Session = Depends(get_db),
):
    """
    Agrega os 4 Golden Signals do SERVIÇO usando weighted average
    das APIs que o compõem (pesos definidos em service_apis).
    """
    since = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)

    rows = db.execute(text("""
        SELECT
            sa.api_id,
            sa.weight,
            sa.is_critical,
            a.name,
            COUNT(m.*)                                                          AS total,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY m.latency_ms)         AS p95,
            SUM(CASE WHEN m.is_error THEN 1 ELSE 0 END)::float
                / NULLIF(COUNT(m.*), 0) * 100                                   AS error_rate,
            SUM(CASE WHEN NOT m.is_error THEN 1 ELSE 0 END)::float
                / NULLIF(COUNT(m.*), 0) * 100                                   AS availability
        FROM service_apis sa
        JOIN apis a ON a.id = sa.api_id
        LEFT JOIN metrics m ON m.api_id = sa.api_id AND m.time >= :since
        WHERE sa.service_id = :service_id
        GROUP BY sa.api_id, sa.weight, sa.is_critical, a.name
    """), {"service_id": service_id, "since": since}).fetchall()

    if not rows:
        return {"service_id": service_id, "data_available": False}

    # Weighted average
    total_weight = sum(r[1] for r in rows)
    weighted_availability = 0.0
    weighted_p95 = 0.0
    weighted_error_rate = 0.0
    apis_detail = []
    has_critical_failure = False

    for r in rows:
        api_id, weight, is_critical, name, total, p95, error_rate, availability = r
        w = weight / total_weight if total_weight > 0 else 0
        avail = availability or 0.0
        ep95 = p95 or 0.0
        err = error_rate or 0.0

        weighted_availability += avail * w
        weighted_p95 += ep95 * w
        weighted_error_rate += err * w

        # API crítica fora derruba o serviço
        if is_critical and avail < 95:
            has_critical_failure = True

        apis_detail.append({
            "api_id": str(api_id),
            "name": name,
            "weight": weight,
            "is_critical": is_critical,
            "availability_pct": round(avail, 2),
            "latency_p95_ms": round(ep95, 2),
            "error_rate_pct": round(err, 2),
            "total_requests": total,
        })

    # Se API crítica falhou, serviço = 0%
    if has_critical_failure:
        weighted_availability = 0.0

    return {
        "service_id": service_id,
        "window_minutes": window_minutes,
        "data_available": True,
        "service": {
            "availability_pct": round(weighted_availability, 2),
            "latency_p95_ms": round(weighted_p95, 2),
            "error_rate_pct": round(weighted_error_rate, 2),
            "has_critical_failure": has_critical_failure,
        },
        "apis": apis_detail,
    }