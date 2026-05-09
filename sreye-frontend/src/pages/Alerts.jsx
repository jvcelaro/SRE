import { useEffect, useState } from "react";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";

const FILTERS = ["TODOS", "ACTIVE", "ACKNOWLEDGED", "RESOLVED"];

const SEVERITY_COLOR = {
  CRITICAL: "text-red-400 bg-red-950 border-red-900",
  WARNING:  "text-yellow-400 bg-yellow-950 border-yellow-900",
};

const STATUS_COLOR = {
  ACTIVE:       "text-red-400 bg-red-950 border-red-900",
  ACKNOWLEDGED: "text-yellow-400 bg-yellow-950 border-yellow-900",
  RESOLVED:     "text-zinc-400 bg-zinc-800 border-zinc-700",
};

const BORDER_COLOR = {
  CRITICAL: "border-l-red-500",
  WARNING:  "border-l-yellow-500",
};

const Badge = ({ label, colorMap }) => (
  <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded border ${colorMap[label] ?? "text-zinc-400 bg-zinc-800 border-zinc-700"}`}>
    {label}
  </span>
);

const timeAgo = (ts) => {
  if (!ts) return "—";
  const diff = Math.floor((Date.now() - new Date(ts)) / 60000);
  if (diff < 1) return "agora";
  if (diff < 60) return `${diff}min atrás`;
  return `${Math.floor(diff / 60)}h atrás`;
};

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("TODOS");
  const [deletingId, setDeletingId] = useState(null);

  const load = () => {
    fetch(`${API_BASE}/api/alerts`, { headers: API_HEADERS })
      .then((r) => r.json())
      .then(setAlerts)
      .catch(() => setAlerts([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const acknowledge = async (id) => {
    await fetch(`${API_BASE}/api/alerts/${id}/acknowledge`, {
      method: "POST", headers: API_HEADERS,
    }).catch(() => {});
    setAlerts((prev) => prev.map((a) =>
      a.id === id ? { ...a, status: "ACKNOWLEDGED" } : a
    ));
  };

  const resolve = async (id) => {
    await fetch(`${API_BASE}/api/alerts/${id}/resolve`, {
      method: "POST", headers: API_HEADERS,
    }).catch(() => {});
    setAlerts((prev) => prev.map((a) =>
      a.id === id ? { ...a, status: "RESOLVED" } : a
    ));
  };

  const reopen = async (id) => {
    await fetch(`${API_BASE}/api/alerts/${id}/reopen`, {
      method: "POST", headers: API_HEADERS,
    }).catch(() => {});
    setAlerts((prev) => prev.map((a) =>
      a.id === id ? { ...a, status: "ACTIVE" } : a
    ));
  };

  const deleteAlert = async (id) => {
    await fetch(`${API_BASE}/api/alerts/${id}`, {
      method: "DELETE", headers: API_HEADERS,
    }).catch(() => {});
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    setDeletingId(null);
  };

  const visible = filter === "TODOS"
    ? alerts
    : alerts.filter((a) => a.status === filter);

  const count = (s) => alerts.filter((a) => a.status === s).length;
  const open  = alerts.filter((a) => a.status !== "RESOLVED").length;

  return (
    <div className="flex flex-col flex-1">
      <Header title="Alerts" subtitle={`${open} alertas abertos`} />
      <div className="flex-1 p-6 space-y-4">

        {/* filtros */}
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`text-[11px] font-mono px-3 py-1.5 rounded border transition-all ${
                filter === f
                  ? "bg-zinc-700 border-zinc-600 text-white"
                  : "bg-transparent border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-600"
              }`}
            >
              {f}
              {f !== "TODOS" && (
                <span className="ml-1.5 text-zinc-600">({count(f)})</span>
              )}
            </button>
          ))}
        </div>

        {loading && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">carregando...</div>
        )}

        {!loading && visible.length === 0 && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">
            nenhum alerta {filter !== "TODOS" ? filter.toLowerCase() : ""}
          </div>
        )}

        <div className="space-y-2">
          {visible.map((a) => {
            const severity = a.severity?.toUpperCase() ?? "WARNING";
            const status   = a.status?.toUpperCase()   ?? "ACTIVE";
            const isDeleting = deletingId === a.id;

            return (
              <div key={a.id}
                className={`border border-zinc-800 border-l-2 ${BORDER_COLOR[severity] ?? "border-l-zinc-600"} bg-zinc-900 rounded-lg transition-all`}
              >
                {/* linha principal */}
                <div className="px-4 py-3 flex items-start gap-4">
                  <div className="flex flex-col gap-1.5 pt-0.5 flex-shrink-0">
                    <Badge label={severity} colorMap={SEVERITY_COLOR} />
                    <Badge label={status}   colorMap={STATUS_COLOR} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-mono leading-snug">{a.message}</p>
                    {(a.violated_signal || a.caused_by_api) && (
                      <p className="text-[11px] text-zinc-500 font-mono mt-1">
                        {a.violated_signal && <>signal: <span className="text-zinc-300">{a.violated_signal}</span></>}
                        {a.caused_by_api  && <> · causa: <span className="text-zinc-300">{a.caused_by_api}</span></>}
                        {a.mttr           && <> · MTTR: <span className="text-green-400">{a.mttr}min</span></>}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className="text-[11px] text-zinc-600 font-mono">{timeAgo(a.created_at)}</span>

                    <div className="flex gap-1.5 flex-wrap justify-end">
                      {status === "ACTIVE" && (
                        <button onClick={() => acknowledge(a.id)}
                          className="text-[11px] font-mono px-2.5 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-yellow-400 hover:border-yellow-800 transition-all">
                          Acknowledge
                        </button>
                      )}
                      {(status === "ACTIVE" || status === "ACKNOWLEDGED") && (
                        <button onClick={() => resolve(a.id)}
                          className="text-[11px] font-mono px-2.5 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-green-400 hover:border-green-800 transition-all">
                          Resolver
                        </button>
                      )}
                      {status === "RESOLVED" && (
                        <button onClick={() => reopen(a.id)}
                          className="text-[11px] font-mono px-2.5 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white hover:border-zinc-500 transition-all">
                          Reabrir
                        </button>
                      )}
                      <button onClick={() => setDeletingId(a.id)}
                        className="p-1.5 rounded text-zinc-600 hover:text-red-400 hover:bg-red-950 transition-all"
                        title="Deletar">
                        <i className="ti ti-trash text-sm" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* confirmação de delete */}
                {isDeleting && (
                  <div className="px-4 pb-3 flex items-center gap-3 border-t border-zinc-800">
                    <span className="text-xs font-mono text-red-400 flex-1">
                      Deletar este alerta permanentemente?
                    </span>
                    <button onClick={() => setDeletingId(null)}
                      className="text-xs font-mono px-3 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white transition-all">
                      Cancelar
                    </button>
                    <button onClick={() => deleteAlert(a.id)}
                      className="text-xs font-mono px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 transition-all">
                      Confirmar
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}