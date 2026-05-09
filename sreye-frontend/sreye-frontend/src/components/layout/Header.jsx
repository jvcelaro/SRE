export default function Header({ title, subtitle }) {
  const now = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="h-13 px-6 flex items-center justify-between bg-zinc-900 border-b border-zinc-800">
      <div>
        <h1 className="text-sm font-medium text-white">{title}</h1>
        {subtitle && (
          <p className="text-xs text-zinc-500 font-mono">{subtitle}</p>
        )}
      </div>
      <div className="flex items-center gap-4 text-xs text-zinc-500 font-mono">
        <span>janela: 15min</span>
        <span>atualizado {now}</span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          live
        </span>
      </div>
    </div>
  );
}
