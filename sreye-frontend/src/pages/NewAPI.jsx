import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

const Field = ({ label, hint, error, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono">{label}</label>
    {children}
    {hint && !error && <span className="text-[11px] text-zinc-600 font-mono">{hint}</span>}
    {error && <span className="text-[11px] text-red-400 font-mono">{error}</span>}
  </div>
);

const inputCls = "bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white font-mono placeholder-zinc-700 focus:outline-none focus:border-zinc-600 transition-colors w-full";

export default function NewAPI() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    name: "",
    url: "",
    method: "GET",
    interval_seconds: 60,
    timeout_seconds: 30,
    max_retries: 3,
    headers: "",
    body: "",
  });

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: null }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Nome obrigatório";
    if (!form.url.trim()) e.url = "URL obrigatória";
    else if (!/^https?:\/\/.+/.test(form.url)) e.url = "URL deve começar com https://";
    if (form.interval_seconds < 60) e.interval_seconds = "Intervalo mínimo: 60 segundos";
    if (form.timeout_seconds < 5) e.timeout_seconds = "Timeout mínimo: 5 segundos";
    if (form.headers) {
      try { JSON.parse(form.headers); } catch { e.headers = "JSON inválido"; }
    }
    return e;
  };

  const submit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setLoading(true);
    const payload = {
      ...form,
      interval_seconds: Number(form.interval_seconds),
      timeout_seconds: Number(form.timeout_seconds),
      max_retries: Number(form.max_retries),
      headers: form.headers ? JSON.parse(form.headers) : {},
      body: form.body || null,
    };
    try {
      const res = await fetch(`${API_BASE}/api/apis`, {
        method: "POST",
        headers: API_HEADERS,
        body: JSON.stringify(payload),
      });
      if (res.ok) navigate("/apis");
      else setErrors({ _global: "Erro ao salvar. Verifique os dados." });
    } catch {
      navigate("/apis");
    } finally {
      setLoading(false);
    }
  };

  const needsBody = ["POST", "PUT", "PATCH"].includes(form.method);

  return (
    <div className="flex flex-col flex-1">
      <Header title="Nova API" subtitle="cadastrar endpoint para monitoramento" />
      <div className="flex-1 p-6">
        <div className="max-w-2xl space-y-5">

          {errors._global && (
            <div className="bg-red-950 border border-red-900 rounded-lg px-4 py-3 text-sm text-red-300 font-mono">
              {errors._global}
            </div>
          )}

          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-5">
            <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono pb-3 border-b border-zinc-800">
              identificação
            </div>

            <Field label="Nome" error={errors.name}>
              <input className={inputCls} placeholder="ex: Stripe Charges"
                value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>

            <div className="flex gap-3">
              <div className="w-28 flex-shrink-0">
                <Field label="Método" error={errors.method}>
                  <select className={inputCls} value={form.method}
                    onChange={(e) => set("method", e.target.value)}>
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </Field>
              </div>
              <div className="flex-1">
                <Field label="URL" error={errors.url}>
                  <input className={inputCls} placeholder="https://api.stripe.com/v1/charges"
                    value={form.url} onChange={(e) => set("url", e.target.value)} />
                </Field>
              </div>
            </div>

            <Field label='Headers (JSON)' hint='ex: {"Authorization": "Bearer token"}' error={errors.headers}>
              <textarea className={inputCls + " resize-none h-20"} placeholder="{}"
                value={form.headers} onChange={(e) => set("headers", e.target.value)} />
            </Field>

            {needsBody && (
              <Field label="Body (JSON)" error={errors.body}>
                <textarea className={inputCls + " resize-none h-20"} placeholder="{}"
                  value={form.body} onChange={(e) => set("body", e.target.value)} />
              </Field>
            )}
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-5">
            <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono pb-3 border-b border-zinc-800">
              coleta
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field label="Intervalo (s)" hint="mínimo 60s" error={errors.interval_seconds}>
                <input type="number" min={60} className={inputCls}
                  value={form.interval_seconds}
                  onChange={(e) => set("interval_seconds", e.target.value)} />
              </Field>
              <Field label="Timeout (s)" hint="mínimo 5s" error={errors.timeout_seconds}>
                <input type="number" min={5} className={inputCls}
                  value={form.timeout_seconds}
                  onChange={(e) => set("timeout_seconds", e.target.value)} />
              </Field>
              <Field label="Max Retries" error={errors.max_retries}>
                <input type="number" min={0} max={5} className={inputCls}
                  value={form.max_retries}
                  onChange={(e) => set("max_retries", e.target.value)} />
              </Field>
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button onClick={() => navigate(-1)}
              className="text-sm font-mono px-4 py-2 border border-zinc-800 rounded-lg text-zinc-400 hover:text-white hover:border-zinc-600 transition-all">
              Cancelar
            </button>
            <button onClick={submit} disabled={loading}
              className="text-sm font-mono px-5 py-2 bg-white text-zinc-950 rounded-lg font-medium hover:bg-zinc-200 transition-all disabled:opacity-50">
              {loading ? "Salvando..." : "Cadastrar API"}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}