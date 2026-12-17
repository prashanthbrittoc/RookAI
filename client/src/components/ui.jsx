export function Button({ variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-accent text-white shadow-sm hover:bg-accent-hover',
    outline: 'border border-line bg-surface text-ink shadow-sm hover:border-accent hover:text-accent',
  };
  return (
    <button
      className={`rounded-full px-5 py-2.5 font-medium transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Input({ label, id, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">{label}</label>}
      <input
        id={id}
        aria-invalid={!!error}
        className="w-full rounded-full border-2 border-line bg-surface px-5 py-2.5 text-ink outline-none transition placeholder:text-gray-400 focus:border-accent focus:ring-4 focus:ring-accent-soft"
        {...props}
      />
      {error && <p className="mt-1.5 px-2 text-sm text-bad">{error}</p>}
    </div>
  );
}

export const Card = ({ className = '', ...props }) => (
  <div className={`rounded-2xl border border-line bg-surface p-6 shadow-[0_2px_12px_rgba(0,0,0,0.04)] ${className}`} {...props} />
);

export const Spinner = () => (
  <div role="status" aria-label="Loading" className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
);

// Small labels, e.g. move grades later: <Badge tone="bad">Blunder</Badge>
export function Badge({ tone = 'neutral', className = '', ...props }) {
  const tones = {
    neutral: 'bg-gray-100 text-gray-700',
    good: 'bg-green-50 text-green-700',
    warn: 'bg-amber-50 text-amber-700',
    bad: 'bg-red-50 text-red-700',
  };
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${tones[tone]} ${className}`} {...props} />;
}

export function ProgressBar({ value, label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}
         className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}