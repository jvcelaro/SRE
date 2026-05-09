import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/layout/Header";
import { API_BASE, API_HEADERS } from "../lib/api";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

const METHOD_COLOR = {
  GET:    "text-green-400 bg-green-950 border-green-900",
  POST:   "text-blue-400 bg-blue-950 border-blue-900",
  PUT:    "text-yellow-400 bg-yellow-950 border-yellow-900",
  PATCH:  "text-orange-400 bg-orange-950 border-orange-900",
  DELETE: "text-red-400 bg-red-950 border-red-900",
};

const inputCls = "bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm text-white font-mono placeholder-zinc-700 focus:outline-none focus:border-zinc-500 transition-colors w-full";

export default function Apis() {
  const [apis, setApis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch(`${API_BASE}/api/apis`, { headers: API_HEADERS })
      .then((r) => r.json())
      .then(setApis)
      .catch(() => setApis([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const startEdit = (api) => {
    setEditingId(api.id);
    setEditForm({
      name: api.name,
      url: api.url,
      method: api.method,
      interval_seconds: api.interval_seconds,
      timeout_seconds: api.timeout_seconds,
      max_retries: api.max_retries,
      enabled: api.enabled,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async (id) => {
    setSaving(true);
    try {
      await fetch(`${API_BASE}/api/apis/${id}`, {
        method: "PATCH",
        headers: API_HEADERS,
        body: JSON.stringify({
          ...editForm,
          interval_seconds: Number(editForm.interval_seconds),
          timeout_seconds: Number(editForm.timeout_seconds),
          max_retries: Number(editForm.max_retries),
        }),
      });
      setEditingId(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const deleteAPI = async (id) => {
    try {
      await fetch(`${API_BASE}/api/apis/${id}`, {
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
      <Header title="APIs" subtitle={`${apis.length} endpoints cadastrados`} />
      <div className="flex-1 p-6">

        <div className="flex justify-between items-center mb-4">
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">
            endpoints monitorados
          </div>
          <Link
            to="/apis/new"
            className="text-xs font-mono px-3 py-1.5 bg-white text-zinc-950 rounded-lg font-medium hover:bg-zinc-200 transition-all flex items-center gap-1.5"
          >
            <i className="ti ti-plus text-sm" aria-hidden="true" />
            Nova API
          </Link>
        </div>

        {loading && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">carregando...</div>
        )}

        {!loading && apis.length === 0 && (
          <div className="text-sm text-zinc-600 font-mono py-8 text-center">
            nenhuma API cadastrada —{" "}
            <Link to="/apis/new" className="text-zinc-400 hover:text-white underline">
              cadastrar agora
            </Link>
          </div>
        )}

        <div className="space-y-2">
          {apis.map((api) => {
            const isEditing = editingId === api.id;
            const isDeleting = deletingId === api.id;

            return (
              <div key={api.id} className={`border rounded-lg transition-all ${isEditing ? "border-zinc-600 bg-zinc-800/60" : "border-zinc-800 bg-zinc-900"}`}>

                {/* linha principal */}
                <div className="px-4 py-3 flex items-center gap-4">
                  <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded border flex-shrink-0 ${METHOD_COLOR[api.method] ?? "text-zinc-400 bg-zinc-800 border-zinc-700"}`}>
                    {api.method}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white font-mono">{api.name}</div>
                    <div className="text-[11px] text-zinc-500 font-mono truncate">{api.url}</div>
                  </div>

                  <div className="flex items-center gap-4 text-[11px] font-mono text-zinc-500 flex-shrink-0">
                    <span>{api.interval_seconds}s</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] border ${api.enabled ? "text-green-400 bg-green-950 border-green-900" : "text-zinc-500 bg-zinc-800 border-zinc-700"}`}>
                      {api.enabled ? "ativa" : "inativa"}
                    </span>

                    {!isEditing && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => startEdit(api)}
                          className="p-1.5 rounded text-zinc-600 hover:text-white hover:bg-zinc-700 transition-all"
                          title="Editar"
                        >
                          <i className="ti ti-pencil text-sm" aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => setDeletingId(api.id)}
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
                      Deletar "{api.name}"? Isso removerá todas as métricas associadas.
                    </span>
                    <button
                      onClick={() => setDeletingId(null)}
                      className="text-xs font-mono px-3 py-1 border border-zinc-700 rounded text-zinc-400 hover:text-white transition-all"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => deleteAPI(api.id)}
                      className="text-xs font-mono px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 transition-all"
                    >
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
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Método</label>
                        <select className={inputCls} value={editForm.method}
                          onChange={(e) => set("method", e.target.value)}>
                          {METHODS.map((m) => <option key={m}>{m}</option>)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">URL</label>
                      <input className={inputCls} value={editForm.url}
                        onChange={(e) => set("url", e.target.value)} />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Intervalo (s)</label>
                        <input type="number" min={60} className={inputCls}
                          value={editForm.interval_seconds}
                          onChange={(e) => set("interval_seconds", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Timeout (s)</label>
                        <input type="number" min={5} className={inputCls}
                          value={editForm.timeout_seconds}
                          onChange={(e) => set("timeout_seconds", e.target.value)} />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono block mb-1">Max Retries</label>
                        <input type="number" min={0} max={5} className={inputCls}
                          value={editForm.max_retries}
                          onChange={(e) => set("max_retries", e.target.value)} />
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
                        <span className="text-xs font-mono text-zinc-400">ativa</span>
                      </div>

                      <div className="flex gap-2 ml-auto">
                        <button onClick={cancelEdit}
                          className="text-xs font-mono px-3 py-1.5 border border-zinc-700 rounded text-zinc-400 hover:text-white transition-all">
                          Cancelar
                        </button>
                        <button onClick={() => saveEdit(api.id)} disabled={saving}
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