import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Header from "../components/layout/Header";
import StatusBadge from "../components/dashboard/StatusBadge";

const MOCK = {
  "1": {
    id: "1", name: "Checkout", status: "critical",
    availability: 98.1, latency_p95: 450, error_rate: 2.1, traffic_rpm: 142,
    slo_availability: 99.8, slo_latency_p95: 300, slo_error_rate: 1.0,
    sla_availability: 99.5, error_budget_remaining: 0.3,
    root_cause: { name: "Stripe", availability: 98.2 },
    apis: [
      { api_id: "s1", name: "Stripe",   weight: 0.4, availability: 98.2, latency_p95: 520, error_rate: 2.8, is_critical: true },
      { api_id: "s2", name: "Auth0",    weight: 0.3, availability: 99.6, latency_p95: 210, error_rate: 0.4, is_critical: true },
      { api_id: "s3", name: "SendGrid", weight: 0.2, availability: 99.9, latency_p95: 140, error_rate: 0.1, is_critical: false },
      { api_id: "s4", name: "ViaCEP",   weight: 0.1, availability: 100,  latency_p95: 90,  error_rate: 0.0, is_critical: false },
    ],
  },
  "2": {
    id: "2", name: "Login", status: "warning",
    availability: 99.3, latency_p95: 320, error_rate: 0.7, traffic_rpm: 87,
    slo_availability: 99.8, slo_latency_p95: 300, slo_error_rate: 1.0,
    sla_availability: 99.5, error_budget_remaining: 0.2,
    root_cause: null,
    apis: [
      { api_id: "a1", name: "Auth0",     weight: 0.7, availability: 99.3, latency_p95: 320, error_rate: 0.7, is_critical: true },
      { api_id: "a2", name: "reCAPTCHA", weight: 0.3, availability: 99.9, latency_p95: 80,  error_rate: 0.1, is_critical: false },
    ],
  },
  "3": {
    id: "3", name: "Notificações", status: "ok",
    availability: 99.8, latency_p95: 180, error_rate: 0.2, traffic_rpm: 310,
    slo_availability: 99.5, slo_latency_p95: 400, slo_error_rate: 1.0,
    sla_availability: 99.0, error_budget_remaining: 0.8,
    root_cause: null,
    apis: [
      { api_id: "n1", name: "SendGrid",  weight: 0.6, availability: 99.8, latency_p95: 190, error_rate: 0.2, is_critical: false },
      { api_id: "n2", name: "OneSignal", weight: 0.4, availability: 99.9, latency_p95: 160, error_rate: 0.1, is_critical: false },
    ],
  },
};

const Signal = ({ label, value, target, unit = "", bad }) => (
  <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
    <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-1">{label}</div>
    <div className={`text-xl font-medium font-mono tracking-tight ${bad ? "text-red-400" : "text-white"}`}>
      {value}{unit}
    </div>
    <div className="text-[11px] text-zinc-600 font-mono mt-1">SLO: {target}{unit}</div>
  </div>
);

export default function ServiceDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch(`http://localhost:8000/api/dashboard/services/${id}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(MOCK[id] ?? null));
  }, [id]);

  if (!data) return (
    <div className="flex-1 flex items-center justify-center text-zinc-600 font-mono text-sm">
      carregando...
    </div>
  );

  return (
    <div className="flex flex-col flex-1">
      <Header
        title={data.name}
        subtitle={`SLO ${data.slo_availability}% · SLA ${data.sla_availability}% · error budget restante: ${data.error_budget_remaining}%`}
      />
      <div className="flex-1 p-6 space-y-6">

        <div className="flex items-center gap-3">
          <StatusBadge status={data.status} />
          <Link to="/" className="text-[11px] text-zinc-600 font-mono hover:text-zinc-400 transition-colors">
            ← voltar ao dashboard
          </Link>
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-3">4 golden signals — serviço</div>
          <div className="grid grid-cols-4 gap-3">
            <Signal label="Availability"  value={data.availability.toFixed(1)} unit="%" target={data.slo_availability} bad={data.availability < data.slo_availability} />
            <Signal label="Latency p95"   value={data.latency_p95} unit="ms" target={data.slo_latency_p95} bad={data.latency_p95 > data.slo_latency_p95} />
            <Signal label="Error Rate"    value={data.error_rate.toFixed(1)} unit="%" target={data.slo_error_rate} bad={data.error_rate > data.slo_error_rate} />
            <Signal label="Traffic"       value={data.traffic_rpm} unit=" rpm" target="—" bad={false} />
          </div>
        </div>

        {data.root_cause && (
          <div className="bg-red-950 border border-red-900 rounded-lg px-4 py-3 flex items-center gap-3">
            <i className="ti ti-alert-triangle text-red-400 text-base" aria-hidden="true" />
            <span className="text-sm font-mono text-red-300">
              causa raiz identificada: <span className="font-medium text-red-200">{data.root_cause.name}</span>
              <span className="text-red-400"> — availability {data.root_cause.availability}%</span>
            </span>
          </div>
        )}

        <div>
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-3">drill-down por api</div>
          <div className="border border-zinc-800 rounded-lg overflow-hidden">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900">
                  <th className="text-left px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">API</th>
                  <th className="text-right px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">Peso</th>
                  <th className="text-right px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">Availability</th>
                  <th className="text-right px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">Latency p95</th>
                  <th className="text-right px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">Error Rate</th>
                  <th className="text-center px-4 py-2.5 text-zinc-600 font-medium uppercase tracking-wider text-[10px]">Crítica</th>
                </tr>
              </thead>
              <tbody>
                {data.apis.map((api, i) => {
                  const isRootCause = data.root_cause?.name === api.name;
                  return (
                    <tr
                      key={api.api_id}
                      className={`border-b border-zinc-800 last:border-0 ${isRootCause ? "bg-red-950/40" : i % 2 === 0 ? "bg-zinc-900" : "bg-zinc-900/50"}`}
                    >
                      <td className="px-4 py-3 flex items-center gap-2">
                        {isRootCause && <i className="ti ti-alert-triangle text-red-400 text-xs" aria-hidden="true" />}
                        <span className={isRootCause ? "text-red-300" : "text-white"}>{api.name}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-zinc-400">{api.weight}</td>
                      <td className={`px-4 py-3 text-right ${api.availability < 99 ? "text-red-400" : "text-white"}`}>
                        {api.availability.toFixed(1)}%
                      </td>
                      <td className={`px-4 py-3 text-right ${api.latency_p95 > 400 ? "text-red-400" : api.latency_p95 > 300 ? "text-yellow-400" : "text-white"}`}>
                        {api.latency_p95}ms
                      </td>
                      <td className={`px-4 py-3 text-right ${api.error_rate > 1 ? "text-red-400" : "text-white"}`}>
                        {api.error_rate.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-center">
                        {api.is_critical
                          ? <span className="text-red-400">sim</span>
                          : <span className="text-zinc-600">não</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
