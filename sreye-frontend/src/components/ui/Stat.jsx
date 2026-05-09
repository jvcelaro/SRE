export default function Stat({ label, value, tone="neutral" }) {
  const toneMap = {
    success: "text-green-400",
    danger: "text-red-400",
    neutral: "text-white"
  };
  return (
    <div className="p-4">
      <div className="text-zinc-400 text-sm">{label}</div>
      <div className={`text-2xl font-semibold ${toneMap[tone]}`}>{value}</div>
    </div>
  );
}