import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from models.database import init_db
from routers import services, apis, metrics, alerts, dashboard

API_SECRET   = os.getenv("API_SECRET", "")
EXEMPT_PATHS = {
    "/api/health",
    "/docs",
    "/openapi.json",
    "/redoc",
    "/api/dashboard",
    "/api/alerts",
    "/api/apis",
    "/api/services",
}


class SecretHeaderMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if any(path.startswith(p) for p in EXEMPT_PATHS):
            return await call_next(request)
        if not API_SECRET:
            return await call_next(request)
        if request.headers.get("X-API-Secret", "") != API_SECRET:
            return Response("Unauthorized", status_code=401)
        return await call_next(request)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="SREye API", version="0.4.0", lifespan=lifespan)

app.add_middleware(CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.add_middleware(SecretHeaderMiddleware)

app.include_router(apis.router,      prefix="/api/apis",      tags=["apis"])
app.include_router(services.router,  prefix="/api/services",  tags=["services"])
app.include_router(metrics.router,   prefix="/api/metrics",   tags=["metrics"])
app.include_router(alerts.router,    prefix="/api/alerts",    tags=["alerts"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "0.4.0"}
