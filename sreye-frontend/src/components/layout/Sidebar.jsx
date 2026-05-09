import { Link, useLocation } from "react-router-dom";

const services = [
  { id: "1", name: "Checkout", status: "critical" },
  { id: "2", name: "Login", status: "warning" },
  { id: "3", name: "Notificações", status: "ok" },
];

const dotColor = {
  critical: "bg-red-500",
  warning: "bg-yellow-500",
  ok: "bg-green-500",
};

export default function Sidebar() {
  const { pathname } = useLocation();

  const navItem = (to, icon, label, badge = null) => {
    const active = pathname === to;
    return (
      <Link
        to={to}
        className={`flex items-center gap-3 px-5 py-2 text-sm border-l-2 transition-all ${
          active
            ? "border-white text-white bg-zinc-800"
            : "border-transparent text-zinc-400 hover:text-white hover:bg-zinc-800/50"
        }`}
      >
        <i className={`ti ${icon} text-base`} aria-hidden="true" />
        <span className="flex-1">{label}</span>
        {badge && (
          <span className="text-xs bg-red-500 text-white rounded px-1.5 py-0.5 font-medium">
            {badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className="w-56 flex-shrink-0 bg-zinc-900 border-r border-zinc-800 flex flex-col">
      <div className="px-5 py-5 border-b border-zinc-800">
        <div className="text-base font-medium tracking-tight text-white font-mono">SREye</div>
        <div className="text-[10px] text-zinc-500 tracking-widest uppercase mt-0.5">
          Site Reliability Eye
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 py-3">
        {navItem("/", "ti-layout-dashboard", "Dashboard")}
        {navItem("/alerts", "ti-bell", "Alerts", "3")}
        {navItem("/apis", "ti-api", "APIs")}
        {navItem("/services", "ti-server", "Services")}
      </nav>

      <div className="px-4 py-3 space-y-2 border-t border-zinc-800">
        <Link
          to="/services/new"
          className="flex items-center justify-center gap-2 w-full py-2 text-xs font-mono border border-zinc-700 rounded-lg text-zinc-400 hover:text-white hover:border-zinc-500 transition-all"
        >
          <i className="ti ti-plus text-sm" aria-hidden="true" />
          Novo Serviço
        </Link>
        <Link
          to="/apis/new"
          className="flex items-center justify-center gap-2 w-full py-2 text-xs font-mono border border-zinc-700 rounded-lg text-zinc-400 hover:text-white hover:border-zinc-500 transition-all"
        >
          <i className="ti ti-plus text-sm" aria-hidden="true" />
          Nova API
        </Link>
      </div>

      <div className="px-5 pt-4 pb-2">
        <span className="text-[10px] tracking-widest uppercase text-zinc-600">Serviços</span>
      </div>

      <div className="flex flex-col gap-0.5">
        {services.map((s) => (
          <Link
            key={s.id}
            to={`/services/${s.id}`}
            className={`flex items-center gap-3 px-5 py-2 text-sm border-l-2 transition-all ${
              pathname === `/services/${s.id}`
                ? "border-white text-white bg-zinc-800"
                : "border-transparent text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor[s.status]}`} />
            <span className="flex-1">{s.name}</span>
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor[s.status]}`} />
          </Link>
        ))}
      </div>

      <div className="mt-auto px-5 py-4 border-t border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-[11px] text-zinc-500 font-mono">workers online</span>
        </div>
      </div>
    </aside>
  );
}