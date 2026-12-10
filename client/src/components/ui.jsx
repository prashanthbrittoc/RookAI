export function Button({ className = '', ...props }) {
  return (
    <button
      className={`rounded-lg bg-blue-500 px-4 py-2 font-medium text-white hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Input({ label, id, error, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-slate-300">{label}</label>
      <input
        id={id}
        aria-invalid={!!error}
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
        {...props}
      />
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}

export const Card = ({ className = '', ...props }) => (
  <div className={`rounded-xl border border-slate-800 bg-slate-900/60 p-6 ${className}`} {...props} />
);

export const Spinner = () => (
  <div role="status" aria-label="Loading" className="h-6 w-6 animate-spin rounded-full border-2 border-slate-600 border-t-blue-500" />
);