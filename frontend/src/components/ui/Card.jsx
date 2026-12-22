export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}
