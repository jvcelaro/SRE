export default function Card({ children, className = "" }) {
  return (
    <div
      className={`
        relative
        bg-gradient-to-b from-zinc-900 to-zinc-950
        border border-zinc-800
        rounded-2xl
        p-5
        shadow-[0_0_0_1px_rgba(255,255,255,0.02)]
        hover:shadow-xl
        transition-all duration-300
        ${className}
      `}
    >
      {children}
      
    </div>
  );
}