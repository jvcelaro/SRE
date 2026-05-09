import { useState } from "react";

export default function ServiceModal({ onClose, onSave }) {
  const [name, setName] = useState("");
  const [sla, setSla] = useState(99.9);

  const submit = () => {
    fetch("http://localhost:8000/api/services", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        name,
        sla_availability: sla
      })
    }).then(() => {
      onSave();
      onClose();
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <div className="bg-zinc-900 p-6 rounded-xl w-96 space-y-4">

        <h2 className="text-lg font-semibold">New Service</h2>

        <input
          className="w-full p-2 bg-zinc-800 rounded"
          placeholder="Service name"
          onChange={e => setName(e.target.value)}
        />

        <input
          className="w-full p-2 bg-zinc-800 rounded"
          type="number"
          value={sla}
          onChange={e => setSla(e.target.value)}
        />

        <div className="flex justify-end gap-2">
          <button onClick={onClose}>Cancel</button>
          <button className="bg-blue-600 px-3 py-1 rounded" onClick={submit}>
            Save
          </button>
        </div>

      </div>
    </div>
  );
}