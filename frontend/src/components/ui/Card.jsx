export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-sand bg-cream p-5 shadow-cozy transition-shadow duration-200 sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}
