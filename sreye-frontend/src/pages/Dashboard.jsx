import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";
import { Chart, registerables } from "chart.js";
Chart.register(...registerables);

const COLORS = ["#378ADD","#1D9E75","#D85A30","#BA7517","#D4537E","#639922"];
const DASH   = [[], [6,3], [3,3], [8,4], [4,2,2,2]];
const WINDOWS = [15, 30, 60];

const MetricCard = ({ label, value, unit, sub, status }) => {
  const statusCls = status === "good" ? "text-green-400" : status === "bad" ? "text-red-400" : "text-yellow-400";
  return (
    <div className="bg-zinc-800/60 rounded-lg p-3">
      <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono mb-1">{label}</div>
      <div className={`text-xl font-medium font-mono tracking-tight ${statusCls}`}>
        {value}<span className="text-sm text-zinc-500 font-normal">{unit}</span>
      </div>
      {sub && <div className="text-[11px] text-zinc-600 font-mono mt-0.5">{sub}</div>}
    </div>
  );
};

const Legend = ({ datasets }) => (
  <div className="flex flex-wrap gap-3 mb-2">
    {datasets.map((d, i) => (
      <span key={i} className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
        <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
        {d.label}
      </span>
    ))}
  </div>
);

function useChart(canvasRef, type, datasets, labels, yOpts) {
  const chartRef = useRef(null);
  useEffect(() => {
    if (!canvasRef.current || !datasets.length) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type,
      data: {
        labels,
        datasets: datasets.map((d, i) => ({
          ...d,
          borderColor: COLORS[i % COLORS.length],
          backgroundColor: COLORS[i % COLORS.length] + "22",
          borderDash: DASH[i % DASH.length],
          tension: 0.3, borderWidth: 2, pointRadius: 3,
          pointBackgroundColor: COLORS[i % COLORS.length],
        })),
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { ...yOpts, grid: { color: "rgba(255,255,255,0.05)" }, border: { display: false }, ticks: { font: { family: "monospace", size: 10 }, color: "#888780" } },
          x: { grid: { display: false }, border: { display: false }, ticks: { font: { family: "monospace", size: 10 }, color: "#888780" } },
        },
      },
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [datasets, labels]);
}

const ChartCard = ({ title, icon, type, datasets, labels, yOpts, legend }) => {
  const ref = useRef(null);
  useChart(ref, type, datasets, labels, yOpts);
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
      <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono mb-2 flex items-center gap-2">
        <i className={`ti ${icon}`} aria-hidden="true" />
        {title}
      </div>
      <Legend datasets={legend ?? datasets} />
      <div className="relative w-full h-44">
        <canvas ref={ref} role="img" aria-label={`Gráfico de ${title}`} />
      </div>
    </div>
  );
};

export default function Dashboard() {
  const [services, setServices] = useState([]);
  const [apis, setApis]         = useState([]);
  const [mode, setMode]         = useState("servico");
  const [selected, setSelected] = useState("all");
  const [window_, setWindow]    = useState(15);
  const [history, setHistory]   = useState({});

  useEffect(() => {
    fetch(`${API_BASE}/api/dashboard/services`, { headers: API_HEADERS })
      .then(r => r.json()).then(setServices).catch(() => {});
    fetch(`${API_BASE}/api/apis`, { headers: API_HEADERS })
      .then(r => r.json()).then(setApis).catch(() => {});
  }, []);

  useEffect(() => {
  fetch(`${API_BASE}/api/dashboard/services`, { headers: API_HEADERS })
    .then(r => r.json()).then(setServices).catch(() => {});
  fetch(`${API_BASE}/api/dashboard/apis`, { headers: API_HEADERS })
    .then(r => r.json()).then(setApis).catch(() => {});
}, []);

  useEffect(() => {
  const items = mode === "servico" ? services : apis;
  if (!items.length) return;

  setHistory(prev => {
    const next = { ...prev };
    items.forEach(item => {
      const h = next[item.id] ?? { avail: [], lat: [], err: [], rpm: [] };
      const maxPts = Math.min(window_, 7);
      next[item.id] = {
        avail: [...h.avail, item.availability  ?? 0].slice(-maxPts),
        lat:   [...h.lat,   item.latency_p95   ?? 0].slice(-maxPts),
        err:   [...h.err,   item.error_rate    ?? 0].slice(-maxPts),
        rpm:   [...h.rpm,   item.traffic_rpm   ?? 0].slice(-maxPts),
      };
    });
    return next;
  });
}, [services, apis, mode, window_]);

  const items = mode === "servico" ? services : apis;
  const filtered = selected === "all" ? items : items.filter(i => i.id === selected);

  const labels = Array.from({ length: Math.min(window_, 7) }, (_, i) =>
    `-${Math.round((Math.min(window_, 7) - 1 - i) * (window_ / Math.max(Math.min(window_, 7) - 1, 1)))}min`
  );

  const makeDs = (signal) => filtered.map((item, i) => ({
    label: item.name,
    data: (history[item.id]?.[signal] ?? [0]).slice(-labels.length),
  }));

  const avg = (signal) => {
    const vals = filtered.flatMap(item => history[item.id]?.[signal] ?? [0]);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };

  const avail = avg("avail");
  const lat   = avg("lat");
  const err   = avg("err");
  const rpm   = avg("rpm");

  const open  = services.filter(s => s.status !== "healthy").length;
  const total = services.length;

  return (
    <div className="flex flex-col flex-1">
      <Header title="Dashboard" subtitle="4 golden signals em tempo real" />
      <div className="flex-1 p-6 space-y-5 overflow-y-auto">

        <div className="grid grid-cols-4 gap-3">
          <MetricCard label="Serviços OK" value={`${total - open}/${total}`} unit="" sub={`${open} com violação`} status={open === 0 ? "good" : "bad"} />
          <MetricCard label="Availability" value={avail.toFixed(1)} unit="%" sub={`SLO: ${mode === "servico" ? "99.5" : "99.0"}%`} status={avail >= 99 ? "good" : avail >= 95 ? "warn" : "bad"} />
          <MetricCard label="Latency p95" value={Math.round(lat)} unit="ms" sub="SLO: 300ms" status={lat <= 300 ? "good" : lat <= 500 ? "warn" : "bad"} />
          <MetricCard label="Error Rate" value={err.toFixed(1)} unit="%" sub="SLO: 1.0%" status={err <= 1 ? "good" : err <= 5 ? "warn" : "bad"} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">tipo</span>
          {["servico", "api"].map(m => (
            <button key={m} onClick={() => { setMode(m); setSelected("all"); }}
              className={`text-[11px] font-mono px-3 py-1 rounded border transition-all ${mode === m ? "bg-zinc-700 border-zinc-600 text-white" : "border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-600"}`}>
              {m === "servico" ? "Serviço" : "API"}
            </button>
          ))}
          <div className="w-px h-4 bg-zinc-800 mx-1" />
          <span className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">filtrar</span>
          <select value={selected} onChange={e => setSelected(e.target.value)}
            className="text-[11px] font-mono px-3 py-1 rounded border border-zinc-800 bg-zinc-900 text-zinc-300 focus:outline-none focus:border-zinc-600">
            <option value="all">Todos</option>
            {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <div className="w-px h-4 bg-zinc-800 mx-1" />
          <span className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">janela</span>
          {WINDOWS.map(w => (
            <button key={w} onClick={() => setWindow(w)}
              className={`text-[11px] font-mono px-3 py-1 rounded border transition-all ${window_ === w ? "bg-zinc-700 border-zinc-600 text-white" : "border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-600"}`}>
              {w < 60 ? `${w}min` : "1h"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <ChartCard title="availability" icon="ti-activity" type="line"
            datasets={makeDs("avail")} labels={labels}
            yOpts={{ min: 0, max: 100, ticks: { callback: v => v + "%" } }} />
          <ChartCard title="latency p95" icon="ti-clock" type="line"
            datasets={makeDs("lat")} labels={labels}
            yOpts={{ min: 0, ticks: { callback: v => v + "ms" } }} />
          <ChartCard title="error rate" icon="ti-alert-triangle" type="line"
            datasets={makeDs("err")} labels={labels}
            yOpts={{ min: 0, ticks: { callback: v => v + "%" } }} />
          <ChartCard title="traffic" icon="ti-trending-up" type="bar"
            datasets={makeDs("rpm")} labels={labels}
            yOpts={{ min: 0, ticks: { callback: v => v + " rpm" } }} />
        </div>

      </div>
    </div>
  );
}