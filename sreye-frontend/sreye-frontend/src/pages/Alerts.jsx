import { useEffect, useState } from "react";
import AlertItem from "../components/alerts/AlertItem";
import Header from "../components/layout/Header";

const MOCK = [
  {
    id: "1", severity: "CRITICAL", status: "ACTIVE",
    message: "Checkout viola SLO — availability 98.1% (target 99.8%). Margem antes de violar SLA: 0.3%",
    violated_signal: "availability", caused_by_api: "Stripe",
    created_at: new Date(Date.now() - 5 * 60000).toISOString(),
  },
  {
    id: "2", severity: "WARNING", status: "ACKNOWLEDGED",
    message: "Login em risco — latency p95 320ms acima do SLO (target 300ms).",
    violated_signal: "latency", caused_by_api: "Auth0",
    created_at: new Date(Date.now() - 12 * 60000).toISOString(),
  },
  {
    id: "3", severity: "WARNING", status: "ACTIVE",
    message: "Checkout — error rate 2.1% acima do SLO (target 1.0%).",
    violated_signal: "errors", caused_by_api: "Stripe",
    created_at: new Date(Date.now() - 5 * 60000).toISOString(),
  },
  {
    id: "4", severity: "CRITICAL", status: "RESOLVED",
    message: "Notificações — availability 98.9% (target 99.5%). Resolvido após restart do SendGrid.",
    violated_signal: "availability", caused_by_api: "SendGrid",
    created_at: new Date(Date.now() - 90 * 60000).toISOString(),
    mttr: 22,
  },
];

const FILTERS = ["TODOS", "ACTIVE", "ACKNOWLEDGED", "RESOLVED"];

export default function Alerts() {
  const [alerts, setAlerts]   = useState([]);
  const [filter, setFilter]   = useState("TODOS");

  useEffect(() => {
    fetch("http://localhost:8000/api/alerts")
      .then((r) => r.json())
      .then(setAlerts)
      .catch(() => setAlerts(MOCK));
  }, []);

  const acknowledge = async (id) => {
    await fetch(`http://localhost:8000/api/alerts/${id}/acknowledge`, { method: "POST" }).catch(() => {});
    setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, status: "ACKNOWLEDGED" } : a));
  };

  const resolve = async (id) => {
    await fetch(`http://localhost:8000/api/alerts/${id}/resolve`, { method: "POST" }).catch(() => {});
    setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, status: "RESOLVED", mttr: 25 } : a));
  };

  const visible = filter === "TODOS" ? alerts : alerts.filter((a) => a.status === filter);

  const count = (s) => alerts.filter((a) => a.status === s).length;

  return (
    <div className="flex flex-col flex-1">
      <Header title="Alerts" subtitle={`${alerts.filter(a => a.status !== "RESOLVED").length} alertas abertos`} />
      <div className="flex-1 p-6 space-y-4">

        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-[11px] font-mono px-3 py-1.5 rounded border transition-all ${
                filter === f
                  ? "bg-zinc-700 border-zinc-600 text-white"
                  : "bg-transparent border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-600"
              }`}
            >
              {f}
              {f !== "TODOS" && (
                <span className="ml-1.5 text-zinc-500">({count(f)})</span>
              )}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {visible.length === 0 && (
            <div className="text-sm text-zinc-600 font-mono py-8 text-center">
              nenhum alerta {filter !== "TODOS" ? filter.toLowerCase() : ""}
            </div>
          )}
          {visible.map((a) => (
            <AlertItem
              key={a.id}
              alert={a}
              onAcknowledge={acknowledge}
              onResolve={resolve}
            />
          ))}
        </div>

      </div>
    </div>
  );
}
