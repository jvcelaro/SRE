export default function Badge({ children, variant="neutral" }) {
  const map = {
    success: "bg-green-500/20 text-green-400",
    warning: "bg-yellow-500/20 text-yellow-400",
    danger: "bg-red-500/20 text-red-400",
    neutral: "bg-zinc-700 text-zinc-300",
  };
  return (
    <span className={`px-2 py-1 rounded-md text-xs font-medium ${map[variant]}`}>
      {children}
    </span>
  );
}