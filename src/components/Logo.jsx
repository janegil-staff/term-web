// src/components/Logo.jsx
export function Logo({ inverted = false }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={inverted ? "#ffffff" : "#1d477b"} />
        <path d="M7 22 L13 15 L18 19 L25 9" fill="none" stroke={inverted ? "#1d477b" : "#ffffff"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="9" r="2.2" fill="#e0332f" />
      </svg>
      <span className={`text-lg font-bold tracking-tight ${inverted ? "text-white" : "text-brand-900"}`}>TERM</span>
    </span>
  );
}
