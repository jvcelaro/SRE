import { useEffect, useState } from "react";
import ServiceCard from "../components/dashboard/ServiceCard";
import Header from "../components/layout/Header";

const MOCK = [
  { id: "1", name: "Checkout",      status: "critical", availability: 98.1, latency_p95: 450, error_rate: 2.1, traffic_rpm: 142, root_cause: "Stripe" },
  { id: "2", name: "Login",         status: "warning",  availability: 99.3, latency_p95: 320, error_rate: 0.7, traffic_rpm: 87,  root_cause: null },
  { id: "3", name: "Notificações",  status: "ok",       availability: 99.8, latency_p95: 180, error_rate: 0.2, traffic_rpm: 310, root_cause: null },
];

const MetricCard = ({ label, value, delta, deltaGood }) => (
  <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
    <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono mb-1">{label}</div>
    <div className="text-2xl font-medium text-white font-mono tracking-tight">{value}</div>
    {delta && (
      <div className={`text-[11px] font-mono mt-1 ${deltaGood ? "text-green-400" : "text-red-400"}`}>
        {delta}
      </div>
    )}
  </div>
);

export default function Dashboard() {
  const [services, setServices] = useState([]);

  useEffect(() => {
    fetch("http://localhost:8000/api/dashboard/services")
      .then((r) => r.json())
      .then(setServices)
      .catch(() => setServices(MOCK));
  }, []);

  const critical = services.filter((s) => s.status === "critical").length;
  const ok       = services.filter((s) => s.status === "ok").length;

  return (
    <div className="flex flex-col flex-1">
      <Header title="Dashboard" subtitle="visão geral dos serviços" />
      <div className="flex-1 p-6 space-y-6">

        <div>
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-3">visão geral</div>
          <div className="grid grid-cols-4 gap-3">
            <MetricCard label="Serviços OK"   value={`${ok}/${services.length}`} delta={`${critical} com violação`} deltaGood={critical === 0} />
            <MetricCard label="Alertas Ativos" value="3" delta="1 crítico" deltaGood={false} />
            <MetricCard label="MTTD médio"    value="5min" delta="−92% vs baseline" deltaGood />
            <MetricCard label="MTTR médio"    value="28min" delta="−75% vs baseline" deltaGood />
          </div>
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-3">
            serviços — 4 golden signals
          </div>
          <div className="grid grid-cols-3 gap-3">
            {services.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
