import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";

const borderColor = {
  critical: "border-l-red-500",
  warning:  "border-l-yellow-500",
  ok:       "border-l-green-500",
};

const valColor = {
  critical: "text-red-400",
  warning:  "text-yellow-400",
  ok:       "text-white",
};

const barColor = {
  critical: "bg-red-500",
  warning:  "bg-yellow-500",
  ok:       "bg-green-500",
};

export default function ServiceCard({ service }) {
  const status = service.status ?? "ok";
  const avail = parseFloat(service.availability ?? 100);

  return (
    <Link to={`/services/${service.id}`}>
      <div
        className={`bg-zinc-900 border border-zinc-800 border-l-2 ${borderColor[status]} rounded-lg p-4 hover:bg-zinc-800/60 transition-all cursor-pointer`}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-white font-mono">{service.name}</span>
          <StatusBadge status={status} />
        </div>

        <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs font-mono">
          <div>
            <div className="text-zinc-600 uppercase tracking-wider text-[10px]">Availability</div>
            <div className={`font-medium mt-0.5 ${valColor[status]}`}>
              {avail.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-zinc-600 uppercase tracking-wider text-[10px]">Latency p95</div>
            <div className={`font-medium mt-0.5 ${service.latency_p95 > 400 ? "text-red-400" : service.latency_p95 > 300 ? "text-yellow-400" : "text-white"}`}>
              {service.latency_p95 ?? "—"}ms
            </div>
          </div>
          <div>
            <div className="text-zinc-600 uppercase tracking-wider text-[10px]">Error Rate</div>
            <div className={`font-medium mt-0.5 ${service.error_rate > 1 ? "text-red-400" : "text-white"}`}>
              {service.error_rate ?? "—"}%
            </div>
          </div>
          <div>
            <div className="text-zinc-600 uppercase tracking-wider text-[10px]">Traffic</div>
            <div className="font-medium mt-0.5 text-white">{service.traffic_rpm ?? "—"} rpm</div>
          </div>
        </div>

        <div className="mt-3 h-0.5 rounded-full bg-zinc-800">
          <div
            className={`h-full rounded-full ${barColor[status]} transition-all`}
            style={{ width: `${Math.min(avail, 100)}%` }}
          />
        </div>

        {service.root_cause && (
          <div className="mt-2.5 pt-2.5 border-t border-zinc-800 flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
            <i className="ti ti-alert-triangle text-red-400 text-xs" aria-hidden="true" />
            causa raiz: <span className="text-red-400">{service.root_cause}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
