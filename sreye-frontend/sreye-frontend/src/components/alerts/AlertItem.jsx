import StatusBadge from "../dashboard/StatusBadge";

const severityBorder = {
  critical: "border-l-red-500",
  warning:  "border-l-yellow-500",
};

export default function AlertItem({ alert, onAcknowledge, onResolve }) {
  const severity = alert.severity?.toLowerCase() ?? "warning";
  const status   = alert.status?.toLowerCase()   ?? "active";

  const timeAgo = (ts) => {
    if (!ts) return "—";
    const diff = Math.floor((Date.now() - new Date(ts)) / 60000);
    if (diff < 1) return "agora";
    if (diff < 60) return `${diff}min atrás`;
    return `${Math.floor(diff / 60)}h atrás`;
  };

  return (
    <div
      className={`bg-zinc-900 border border-zinc-800 border-l-2 ${severityBorder[severity] ?? "border-l-zinc-600"} rounded-lg px-4 py-3 flex items-start gap-4`}
    >
      <div className="flex flex-col gap-1.5 pt-0.5 min-w-[90px]">
        <StatusBadge status={severity} />
        <StatusBadge status={status} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm text-white font-mono leading-snug">{alert.message}</p>
        {alert.violated_signal && (
          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
            signal: <span className="text-zinc-300">{alert.violated_signal}</span>
            {alert.caused_by_api && (
              <> · causa: <span className="text-zinc-300">{alert.caused_by_api}</span></>
            )}
          </p>
        )}
      </div>

      <div className="flex flex-col items-end gap-2 flex-shrink-0">
        <span className="text-[11px] text-zinc-600 font-mono">{timeAgo(alert.created_at)}</span>
        <div className="flex gap-2">
          {status === "active" && (
            <button
              onClick={() => onAcknowledge?.(alert.id)}
              className="text-[11px] font-mono px-2.5 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white hover:border-zinc-500 transition-all"
            >
              Acknowledge
            </button>
          )}
          {(status === "active" || status === "acknowledged") && (
            <button
              onClick={() => onResolve?.(alert.id)}
              className="text-[11px] font-mono px-2.5 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-green-400 hover:border-green-700 transition-all"
            >
              Resolver
            </button>
          )}
          {status === "resolved" && alert.mttr && (
            <span className="text-[11px] font-mono text-green-500">MTTR: {alert.mttr}min</span>
          )}
        </div>
      </div>
    </div>
  );
}
