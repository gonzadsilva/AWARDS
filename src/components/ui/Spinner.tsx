export default function Spinner({ label, className = '' }: { label?: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center gap-3 ${className}`} role="status" aria-live="polite">
      <span className="relative block h-10 w-10">
        <span className="absolute inset-0 rounded-full border-2 border-neon/15" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-neon shadow-neon" />
      </span>
      {label && <span className="text-xs font-semibold uppercase tracking-[0.2em] text-snow/50">{label}</span>}
    </div>
  );
}
