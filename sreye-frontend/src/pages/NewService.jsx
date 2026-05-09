import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";

const MOCK_APIS = [
  { id: "s1", name: "Stripe",    url: "https://api.stripe.com/v1/charges" },
  { id: "s2", name: "Auth0",     url: "https://auth0.com/api/v2" },
  { id: "s3", name: "SendGrid",  url: "https://api.sendgrid.com/v3/mail" },
  { id: "s4", name: "ViaCEP",    url: "https://viacep.com.br/ws" },
  { id: "s5", name: "reCAPTCHA", url: "https://www.google.com/recaptcha/api/siteverify" },
];

const inputCls = "bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white font-mono placeholder-zinc-700 focus:outline-none focus:border-zinc-600 transition-colors w-full";

const Field = ({ label, hint, error, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono">{label}</label>
    {children}
    {hint && !error && <span className="text-[11px] text-zinc-600 font-mono">{hint}</span>}
    {error && <span className="text-[11px] text-red-400 font-mono">{error}</span>}
  </div>
);

const SLAField = ({ label, value, onChange, unit, error }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono">{label}</label>
    <div className="relative">
      <input
        type="number" step="0.1" min={0}
        className={inputCls + " pr-10"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-600 font-mono">{unit}</span>
    </div>
    {error && <span className="text-[11px] text-red-400 font-mono">{error}</span>}
  </div>
);

export default function NewService() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [availableAPIs, setAvailableAPIs] = useState([]);
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    name: "",
    description: "",
    owner: "",
    sla_availability: 99.5,
    sla_latency_p95: 500,
    sla_error_rate: 2.0,
    slo_availability: 99.8,
    slo_latency_p95: 300,
    slo_error_rate: 1.0,
  });

  const [selectedAPIs, setSelectedAPIs] = useState([]);

  useEffect(() => {
    fetch("http://localhost:8000/api/apis")
      .then((r) => r.json())
      .then(setAvailableAPIs)
      .catch(() => setAvailableAPIs(MOCK_APIS));
  }, []);

  const setField = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: null }));
  };

  const toggleAPI = (api) => {
    setSelectedAPIs((prev) => {
        const exists = prev.find((a) => a.id === api.id);
        if (exists) return prev.filter((a) => a.id !== api.id);
        return [...prev, { ...api, weight: "", is_critical: false, role_description: "" }];
    });
    setErrors((e) => ({ ...e, apis: null, weights: null }));
    };

  const updateAPIField = (id, k, v) => {
    setSelectedAPIs((prev) =>
      prev.map((a) => a.id === id ? { ...a, [k]: v } : a)
    );
  };

  const totalWeight = selectedAPIs.reduce((s, a) => s + Number(a.weight || 0), 0);
  const weightOk = Math.abs(totalWeight - 1.0) < 0.001;

  const distributeWeights = () => {
    if (!selectedAPIs.length) return;
    const w = (1 / selectedAPIs.length).toFixed(2);
    setSelectedAPIs((prev) => prev.map((a, i) => ({
      ...a,
      weight: i === prev.length - 1
        ? (1 - w * (prev.length - 1)).toFixed(2)
        : w,
    })));
  };

  const errorBudget = () => {
    const margin = (form.slo_availability - form.sla_availability).toFixed(2);
    const downMinDay = ((100 - form.slo_availability) / 100 * 24 * 60).toFixed(1);
    return { margin, downMinDay };
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Nome obrigatório";
    if (!form.owner.trim()) e.owner = "Owner obrigatório";
    if (!selectedAPIs.length) e.apis = "Selecione ao menos uma API";
    if (!weightOk && selectedAPIs.length) e.weights = `Soma dos pesos deve ser 1.0 (atual: ${totalWeight.toFixed(2)})`;
    if (Number(form.slo_availability) <= Number(form.sla_availability))
      e.slo_availability = "SLO deve ser mais restritivo que SLA (maior %)";
    if (Number(form.slo_latency_p95) >= Number(form.sla_latency_p95))
      e.slo_latency_p95 = "SLO deve ser mais restritivo que SLA (menor ms)";
    if (Number(form.slo_error_rate) >= Number(form.sla_error_rate))
      e.slo_error_rate = "SLO deve ser mais restritivo que SLA (menor %)";
    return e;
  };

  const submit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setLoading(true);
    const payload = {
      name: form.name,
      description: form.description,
      owner: form.owner,
      sla_availability: Number(form.sla_availability),
      sla_latency_p95: Number(form.sla_latency_p95),
      sla_error_rate: Number(form.sla_error_rate),
      slo_availability: Number(form.slo_availability),
      slo_latency_p95: Number(form.slo_latency_p95),
      slo_error_rate: Number(form.slo_error_rate),
      apis: selectedAPIs.map((a) => ({
        api_id: a.id,
        weight: Number(a.weight),
        is_critical: a.is_critical,
        role_description: a.role_description,
      })),
    };
    try {
      const res = await fetch(`${API_BASE}/api/services/`, {
        method: "POST",
        headers: API_HEADERS,
        body: JSON.stringify(payload),
        });
      if (res.ok) navigate("/");
      else setErrors({ _global: "Erro ao salvar. Verifique os dados." });
    } catch {
      setErrors({ _global: "Backend indisponível." });
    } finally {
      setLoading(false);
    }
  };

  const { margin, downMinDay } = errorBudget();

  return (
    <div className="flex flex-col flex-1">
      <Header title="Novo Serviço" subtitle="definir SLA, SLO e APIs monitoradas" />
      <div className="flex-1 p-6">
        <div className="max-w-2xl space-y-5">

          {errors._global && (
            <div className="bg-red-950 border border-red-900 rounded-lg px-4 py-3 text-sm text-red-300 font-mono">
              {errors._global}
            </div>
          )}

          {/* Identificação */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-5">
            <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono pb-3 border-b border-zinc-800">
              identificação
            </div>
            <Field label="Nome do Serviço" error={errors.name}>
              <input className={inputCls} placeholder="ex: Checkout"
                value={form.name} onChange={(e) => setField("name", e.target.value)} />
            </Field>
            <Field label="Descrição" hint="opcional">
              <input className={inputCls} placeholder="ex: Processo de pagamento e confirmação de pedido"
                value={form.description} onChange={(e) => setField("description", e.target.value)} />
            </Field>
            <Field label="Owner (email)" error={errors.owner}>
              <input className={inputCls} placeholder="ex: cto@empresa.com"
                value={form.owner} onChange={(e) => setField("owner", e.target.value)} />
            </Field>
          </div>

          {/* SLA */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">SLA</div>
                <div className="text-[11px] text-zinc-600 font-mono mt-0.5">contrato com o cliente — informativo</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <SLAField label="Availability" unit="%" value={form.sla_availability}
                onChange={(v) => setField("sla_availability", v)} />
              <SLAField label="Latency p95" unit="ms" value={form.sla_latency_p95}
                onChange={(v) => setField("sla_latency_p95", v)} />
              <SLAField label="Error Rate" unit="%" value={form.sla_error_rate}
                onChange={(v) => setField("sla_error_rate", v)} />
            </div>
          </div>

          {/* SLO */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">SLO</div>
                <div className="text-[11px] text-zinc-600 font-mono mt-0.5">objetivo interno — base para alertas</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <SLAField label="Availability" unit="%" value={form.slo_availability}
                error={errors.slo_availability}
                onChange={(v) => setField("slo_availability", v)} />
              <SLAField label="Latency p95" unit="ms" value={form.slo_latency_p95}
                error={errors.slo_latency_p95}
                onChange={(v) => setField("slo_latency_p95", v)} />
              <SLAField label="Error Rate" unit="%" value={form.slo_error_rate}
                error={errors.slo_error_rate}
                onChange={(v) => setField("slo_error_rate", v)} />
            </div>

            {Number(margin) > 0 && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 flex items-center gap-6 font-mono text-xs">
                <div>
                  <div className="text-zinc-600 text-[10px] uppercase tracking-wider">margem SLO → SLA</div>
                  <div className="text-green-400 font-medium mt-0.5">{margin}%</div>
                </div>
                <div>
                  <div className="text-zinc-600 text-[10px] uppercase tracking-wider">downtime tolerado/dia</div>
                  <div className="text-white font-medium mt-0.5">{downMinDay} min</div>
                </div>
                <div>
                  <div className="text-zinc-600 text-[10px] uppercase tracking-wider">alerta dispara em</div>
                  <div className="text-amber-400 font-medium mt-0.5">{form.slo_availability}%</div>
                </div>
              </div>
            )}
          </div>

          {/* APIs */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">APIs</div>
                <div className="text-[11px] text-zinc-600 font-mono mt-0.5">selecione e configure os pesos</div>
              </div>
              {selectedAPIs.length > 0 && (
                <button onClick={distributeWeights}
                  className="text-[11px] font-mono px-3 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white hover:border-zinc-500 transition-all">
                  distribuir igualmente
                </button>
              )}
            </div>

            {errors.apis && (
              <p className="text-[11px] text-red-400 font-mono">{errors.apis}</p>
            )}

            <div className="space-y-2">
              {availableAPIs.map((api) => {
                const selected = selectedAPIs.find((a) => a.id === api.id);
                return (
                  <div key={api.id}
                    className={`border rounded-lg transition-all ${selected ? "border-zinc-600 bg-zinc-800/50" : "border-zinc-800 bg-zinc-950"}`}>
                    <div
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                      onClick={() => toggleAPI(api)}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${selected ? "bg-white border-white" : "border-zinc-700"}`}>
                        {selected && <i className="ti ti-check text-zinc-950 text-xs" aria-hidden="true" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-white font-mono">{api.name}</div>
                        <div className="text-[11px] text-zinc-600 font-mono truncate">{api.url}</div>
                      </div>
                    </div>

                    {!!selectedAPIs.find((a) => a.id === api.id) && (
  <div className="px-4 pb-4 pt-1 border-t border-zinc-700 space-y-3">
    <div className="flex gap-4 items-end">
      <div className="w-28">
        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1.5">Peso</label>
        <input type="number" step="0.1" min={0} max={1}
          className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-full focus:outline-none focus:border-zinc-500"
          value={selectedAPIs.find((a) => a.id === api.id).weight}
          onChange={(e) => updateAPIField(api.id, "weight", e.target.value)}
        />
      </div>
      <div className="flex-1">
        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1.5">Papel no serviço</label>
        <input
          className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-full focus:outline-none focus:border-zinc-500 placeholder-zinc-700"
          placeholder="ex: processamento de pagamento"
          value={selectedAPIs.find((a) => a.id === api.id).role_description}
          onChange={(e) => updateAPIField(api.id, "role_description", e.target.value)}
        />
      </div>
      <div
        className="flex items-center gap-2 pb-2 cursor-pointer select-none"
        onClick={() => updateAPIField(api.id, "is_critical", !selectedAPIs.find((a) => a.id === api.id).is_critical)}
      >
        <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${selectedAPIs.find((a) => a.id === api.id).is_critical ? "bg-red-500 border-red-500" : "border-zinc-700"}`}>
          {selectedAPIs.find((a) => a.id === api.id).is_critical && <i className="ti ti-check text-white text-xs" aria-hidden="true" />}
        </div>
        <span className="text-[11px] font-mono text-zinc-400 whitespace-nowrap">crítica</span>
      </div>
    </div>
  </div>
)}
                  </div>
                );
              })}
            </div>

            {selectedAPIs.length > 0 && (
              <div className={`flex items-center gap-2 font-mono text-xs px-1 ${weightOk ? "text-green-400" : "text-amber-400"}`}>
                <i className={`ti ${weightOk ? "ti-circle-check" : "ti-alert-triangle"} text-sm`} aria-hidden="true" />
                soma dos pesos: {totalWeight.toFixed(2)} {weightOk ? "✓" : `(faltam ${(1 - totalWeight).toFixed(2)})`}
                {errors.weights && <span className="text-red-400 ml-2">{errors.weights}</span>}
              </div>
            )}
          </div>

          <div className="flex gap-3 justify-end">
            <button
              onClick={() => navigate(-1)}
              className="text-sm font-mono px-4 py-2 border border-zinc-800 rounded-lg text-zinc-400 hover:text-white hover:border-zinc-600 transition-all"
            >
              Cancelar
            </button>
            <button
              onClick={submit}
              disabled={loading}
              className="text-sm font-mono px-5 py-2 bg-white text-zinc-950 rounded-lg font-medium hover:bg-zinc-200 transition-all disabled:opacity-50"
            >
              {loading ? "Salvando..." : "Criar Serviço"}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
