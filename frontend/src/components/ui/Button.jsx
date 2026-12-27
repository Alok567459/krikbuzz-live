const VARIANT_CLASSES = {
  primary:
    'bg-forest text-cream hover:bg-forest-hover shadow-sm focus:ring-forest/40',
  secondary:
    'bg-beige text-charcoal hover:bg-sand/70 border border-sand focus:ring-sage/40',
  ghost: 'text-charcoal-muted hover:bg-beige hover:text-charcoal focus:ring-sage/30',
};

export function Button({
  children,
  variant = 'primary',
  type = 'button',
  className = '',
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-150 focus:outline-none focus:ring-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
