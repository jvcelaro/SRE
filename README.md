# SREye — Service-Centric API Monitoring

Plataforma de monitoramento de microserviços baseada nos **4 Golden Signals de SRE** (Latency, Traffic, Errors, Saturation).

Monitora **serviços de negócio** (ex: Checkout, Login) compostos por múltiplas APIs de terceiros e identifica automaticamente a causa raiz quando um SLA é violado.

## Stack

| Camada | Tech |
|--------|------|
| Backend | FastAPI + SQLAlchemy |
| Workers | Celery + Redis |
| Banco | PostgreSQL 16 + TimescaleDB |
| Frontend | React + Vite + Tailwind |

## Setup rápido

```bash
# 1. Clonar e configurar env
git clone https://github.com/seu-usuario/sreye.git && cd sreye
cp .env.example .env

# 2. Subir tudo
docker-compose up -d

# 3. Verificar
curl http://localhost:8000/api/health
# {"status": "ok", "version": "0.1.0"}
```

## Estrutura

```
sreye/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── models/              # SQLAlchemy + TimescaleDB
│   ├── routers/             # Endpoints REST
│   ├── workers/             # Celery tasks
│   └── tests/
└── frontend/
    └── src/
        ├── pages/
        └── components/
```

## Sprints

| Sprint | Status | Entrega |
|--------|--------|---------|
| S0 | ✅ Done | Infra, DB, Auth |
| S1 | 🔲 | Cadastro Services + APIs |
| S2 | 🔲 | Coleta 4 Golden Signals |
| S3 | 🔲 | SLA Check + Alertas |
| S4 | 🔲 | Dashboard Service-First |
| S5 | 🔲 | Testes + Deploy |
