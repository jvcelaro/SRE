import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";

const statusColor = (enabled) =>
  enabled
    ? "text-green-400 bg-green-950 border-green-900"
    : "text-zinc-500 bg-zinc-800 border-zinc-700";

const inputCls =
  "bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm text-white font-mono placeholder-zinc-700 focus:outline-none focus:border-zinc-500 transition-colors w-full";

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch(`${API_BASE}/api/services`, { headers: API_HEADERS })
      .then((r) => r.json())
      .then(setServices)
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const startEdit = (s) => {
    setEditingId(s.id);
    setEditForm({
      name: s.name,
      description: s.description ?? "",
      owner: s.owner,
      sla_availability: s.sla.availability,
      sla_latency_p95: s.sla.latency_p95,
      sla_error_rate: s.sla.error_rate,
      slo_availability: s.slo.availability,
      slo_latency_p95: s.slo.latency_p95,
      slo_error_rate: s.slo.error_rate,
      enabled: s.enabled,
    });
  };

  const cancelEdit = () => { setEditingId(null); setEditForm({}); };

  const saveEdit = async (id) => {
    setSaving(true);
    try {
      await fetch(`${API_BASE}/api/services/${id}`, {
        method: "PATCH",
        headers: API_HEADERS,
        body: JSON.stringify({
          ...editForm,
          sla_availability: Number(editForm.sla_availability),
          sla_latency_p95: Number(editForm.sla_latency_p95),
          sla_error_rate: Number(editForm.sla_error_rate),
          slo_availability: Number(editForm.slo_availability),
          slo_latency_p95: Number(editForm.slo_latency_p95),
          slo_error_rate: Number(editForm.slo_error_rate),
        }),
      });
      setEditingId(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const deleteService = async (id) => {
    try {
      await fetch(`${API_BASE}/api/services/${id}`, {
        method: "DELETE",
        headers: API_HEADERS,
      });
      setDeletingId(null);
      load();
    } catch {
      setDeletingId(null);
    }
  };

  const set = (k, v) => setEditForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="flex flex-col flex-1">
      <Header title="Serviços" subtitle={`${services.length} serviços cadastrados`} />
      <div className="flex-1 p-6">

        <div className="flex justify-between items-center mb-4">
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">
            serviços de negócio
          </div>
          <Link
            to="/services/new"
            className="text-xs font-mono px-3 py-1.5 bg-white text-zinc-950 rounded-lg font-medium hover:bg-zinc-200 transition-all flex items-center gap-1.5"
          >
            <i className="ti ti-plus text-sm" aria-hidden="true" />
            Novo Serviço
          </Link>
        </div>

        {loading && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">carregando...</div>
        )}

        {!loading && services.length === 0 && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">
            nenhum serviço cadastrado —{" "}
            <Link to="/services/new" className="text-zinc-400 hover:text-white underline">
              criar agora
            </Link>
          </div>
        )}

        <div className="space-y-2">
          {services.map((s) => {
            const isEditing = editingId === s.id;
            const isDeleting = deletingId === s.id;

            return (
              <div key={s.id} className={`border rounded-lg transition-all ${isEditing ? "border-zinc-600 bg-zinc-800/60" : "border-zinc-800 bg-zinc-900"}`}>

                {/* linha principal */}
                <div className="px-4 py-3 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white font-mono">{s.name}</div>
                    {s.description && (
                      <div className="text-[11px] text-zinc-500 font-mono truncate">{s.description}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-[11px] font-mono text-zinc-500 flex-shrink-0">
                    <div>
                      <span className="text-zinc-600">SLA </span>
                      <span className="text-zinc-300">{s.sla.availability}%</span>
                    </div>
                    <div>
                      <span className="text-zinc-600">SLO </span>
                      <span className="text-zinc-300">{s.slo.availability}%</span>
                    </div>
                    <div>
                      <span className="text-zinc-600">APIs </span>
                      <span className="text-zinc-300">{s.apis?.length ?? 0}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] border ${statusColor(s.enabled)}`}>
                      {s.enabled ? "ativo" : "inativo"}
                    </span>

                    {!isEditing && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => startEdit(s)}
                          className="p-1.5 rounded text-zinc-600 hover:text-white hover:bg-zinc-700 transition-all"
                          title="Editar"
                        >
                          <i className="ti ti-pencil text-sm" aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => setDeletingId(s.id)}
                          className="p-1.5 rounded text-zinc-600 hover:text-red-400 hover:bg-red-950 transition-all"
                          title="Deletar"
                        >
                          <i className="ti ti-trash text-sm" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* confirmação de delete */}
                {isDeleting && (
                  <div className="px-4 pb-3 pt-0 flex items-center gap-3 border-t border-zinc-800">
                    <span className="text-xs font-mono text-red-400 flex-1">
                      Deletar "{s.name}"? Todos os alertas e SLOs associados serão removidos.
                    </span>
                    <button onClick={() => setDeletingId(null)}
                      className="text-xs font-mono px-3 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white transition-all">
                      Cancelar
                    </button>
                    <button onClick={() => deleteService(s.id)}
                      className="text-xs font-mono px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 transition-all">
                      Confirmar
                    </button>
                  </div>
                )}

                {/* form de edição inline */}
                {isEditing && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-700 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Nome</label>
                        <input className={inputCls} value={editForm.name}
                          onChange={(e) => set("name", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Owner</label>
                        <input className={inputCls} value={editForm.owner}
                          onChange={(e) => set("owner", e.target.value)} />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Descrição</label>
                      <input className={inputCls} value={editForm.description}
                        onChange={(e) => set("description", e.target.value)} />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-3 text-[10px] uppercase tracking-widest text-zinc-600 font-mono pt-1">SLA</div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Availability %</label>
                        <input type="number" step="0.1" className={inputCls}
                          value={editForm.sla_availability}
                          onChange={(e) => set("sla_availability", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Latency p95 ms</label>
                        <input type="number" className={inputCls}
                          value={editForm.sla_latency_p95}
                          onChange={(e) => set("sla_latency_p95", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Error Rate %</label>
                        <input type="number" step="0.1" className={inputCls}
                          value={editForm.sla_error_rate}
                          onChange={(e) => set("sla_error_rate", e.target.value)} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-3 text-[10px] uppercase tracking-widest text-zinc-600 font-mono pt-1">SLO</div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Availability %</label>
                        <input type="number" step="0.1" className={inputCls}
                          value={editForm.slo_availability}
                          onChange={(e) => set("slo_availability", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Latency p95 ms</label>
                        <input type="number" className={inputCls}
                          value={editForm.slo_latency_p95}
                          onChange={(e) => set("slo_latency_p95", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-mono block mb-1">Error Rate %</label>
                        <input type="number" step="0.1" className={inputCls}
                          value={editForm.slo_error_rate}
                          onChange={(e) => set("slo_error_rate", e.target.value)} />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center gap-2 cursor-pointer select-none"
                        onClick={() => set("enabled", !editForm.enabled)}
                      >
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${editForm.enabled ? "bg-green-500 border-green-500" : "border-zinc-600"}`}>
                          {editForm.enabled && <i className="ti ti-check text-white text-xs" aria-hidden="true" />}
                        </div>
                        <span className="text-xs font-mono text-zinc-400">ativo</span>
                      </div>

                      <div className="flex gap-2 ml-auto">
                        <button onClick={cancelEdit}
                          className="text-xs font-mono px-3 py-1.5 border border-zinc-700 rounded text-zinc-400 hover:text-white transition-all">
                          Cancelar
                        </button>
                        <button onClick={() => saveEdit(s.id)} disabled={saving}
                          className="text-xs font-mono px-3 py-1.5 bg-white text-zinc-950 rounded font-medium hover:bg-zinc-200 transition-all disabled:opacity-50">
                          {saving ? "Salvando..." : "Salvar"}
                        </button>
                      </div>
                    </div>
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