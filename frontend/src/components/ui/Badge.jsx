const VARIANT_CLASSES = {
  neutral: 'bg-beige text-charcoal-muted border-sand',
  success: 'bg-forest-soft text-forest border-sage-soft',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function Badge({ children, variant = 'neutral', className = '', ...props }) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
