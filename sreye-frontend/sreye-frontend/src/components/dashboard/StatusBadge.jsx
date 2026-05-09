const variants = {
  critical: "bg-red-950 text-red-400 border border-red-800",
  warning:  "bg-yellow-950 text-yellow-400 border border-yellow-800",
  ok:       "bg-green-950 text-green-400 border border-green-800",
  active:       "bg-red-950 text-red-400 border border-red-800",
  acknowledged: "bg-yellow-950 text-yellow-400 border border-yellow-800",
  resolved:     "bg-zinc-800 text-zinc-400 border border-zinc-700",
};

export default function StatusBadge({ status }) {
  const cls = variants[status?.toLowerCase()] ?? "bg-zinc-800 text-zinc-400";
  return (
    <span className={`text-[10px] font-medium tracking-wide uppercase px-2 py-0.5 rounded font-mono ${cls}`}>
      {status}
    </span>
  );
}
