"""
Router do Dashboard — queries analíticas sobre Golden Signals por serviço.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from models.database import get_db
from models.service import Service
from core.cache import cache_get, cache_set

router = APIRouter()


@router.get("/services")
def get_services_dashboard(db: Session = Depends(get_db)):
    cache_key = "dashboard:services"
    cached = cache_get(cache_key)
    if cached:
        return cached

    services = db.query(Service).filter(Service.enabled == True).all()
    result = []

    for service in services:
        row = db.execute(text("""
            SELECT
                AVG(availability)    AS availability,
                AVG(p95)             AS latency,
                AVG(error_rate)      AS error_rate,
                SUM(total_requests) / 15.0 AS traffic_rpm
            FROM (
                SELECT
                    se.weight,
                    SUM(CASE WHEN NOT m.is_error THEN 1 ELSE 0 END)::float /
                        NULLIF(COUNT(m.id), 0) * 100           AS availability,
                    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY m.latency_ms) AS p95,
                    SUM(CASE WHEN m.is_error THEN 1 ELSE 0 END)::float /
                        NULLIF(COUNT(m.id), 0) * 100           AS error_rate,
                    COUNT(m.id)                                AS total_requests
                FROM service_endpoints se
                LEFT JOIN metrics m ON m.endpoint_id = se.endpoint_id
                    AND m.time >= now() - interval '15 minutes'
                WHERE se.service_id = :sid
                GROUP BY se.endpoint_id, se.weight
            ) t
        """), {"sid": service.id}).fetchone()

        availability = float(row[0] or 0) if row else 0.0
        latency      = float(row[1] or 0) if row else 0.0
        error_rate   = float(row[2] or 0) if row else 0.0
        traffic_rpm  = float(row[3] or 0) if row else 0.0

        status = (
            "healthy"  if availability >= service.slo_availability else
            "warning"  if availability >= service.sla_availability else
            "critical"
        )

        result.append({
            "id":           service.id,
            "name":         service.name,
            "availability": round(availability, 2),
            "latency_p95":  round(latency, 2),
            "error_rate":   round(error_rate, 2),
            "traffic_rpm":  round(traffic_rpm, 2),
            "status":       status,
        })

    cache_set(cache_key, result, ttl=60)
    return result


@router.get("/services/{service_id}")
def get_service_detail(service_id: str, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            se.endpoint_id,
            ad.name,
            se.weight,
            se.is_critical,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY m.latency_ms)         AS p95,
            SUM(CASE WHEN m.is_error THEN 1 ELSE 0 END)::float /
                NULLIF(COUNT(m.id), 0) * 100                                    AS error_rate,
            SUM(CASE WHEN NOT m.is_error THEN 1 ELSE 0 END)::float /
                NULLIF(COUNT(m.id), 0) * 100                                    AS availability
        FROM service_endpoints se
        JOIN api_endpoints ae ON ae.id = se.endpoint_id
        JOIN api_definitions ad ON ad.id = ae.definition_id
        LEFT JOIN metrics m ON m.endpoint_id = se.endpoint_id
            AND m.time >= now() - interval '15 minutes'
        WHERE se.service_id = :sid
        GROUP BY se.endpoint_id, ad.name, se.weight, se.is_critical
    """), {"sid": service_id}).fetchall()

    endpoints = [{
        "endpoint_id":  str(r[0]),
        "name":         r[1],
        "weight":       r[2],
        "is_critical":  r[3],
        "latency_p95":  round(r[4] or 0, 2),
        "error_rate":   round(r[5] or 0, 2),
        "availability": round(r[6] or 0, 2),
    } for r in rows]

    root = min(endpoints, key=lambda x: x["availability"]) if endpoints else None

    return {"service_id": service_id, "endpoints": endpoints, "root_cause": root}


@router.get("/apis")
def get_apis_dashboard(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            ae.id,
            ad.name,
            SUM(CASE WHEN NOT m.is_error THEN 1 ELSE 0 END)::float /
                NULLIF(COUNT(m.id), 0) * 100                            AS availability,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY m.latency_ms) AS latency_p95,
            SUM(CASE WHEN m.is_error THEN 1 ELSE 0 END)::float /
                NULLIF(COUNT(m.id), 0) * 100                            AS error_rate,
            COUNT(m.id) / 15.0                                          AS traffic_rpm
        FROM api_endpoints ae
        JOIN api_definitions ad ON ad.id = ae.definition_id
        LEFT JOIN metrics m ON m.endpoint_id = ae.id
            AND m.time >= now() - interval '15 minutes'
        WHERE ae.enabled = true
        GROUP BY ae.id, ad.name
    """)).fetchall()

    return [{
        "id":           str(r[0]),
        "name":         r[1],
        "availability": round(r[2] or 0, 2),
        "latency_p95":  round(r[3] or 0, 2),
        "error_rate":   round(r[4] or 0, 2),
        "traffic_rpm":  round(r[5] or 0, 2),
    } for r in rows]
