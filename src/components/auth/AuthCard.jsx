// src/components/auth/AuthCard.jsx
import { Logo } from "../Logo";

export function AuthCard({ title, subtitle, children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo inverted />
        </div>
        <div className="rounded-xl bg-white p-6 shadow-2xl sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-brand-100">Total Enterprise Risk Manager</p>
      </div>
    </main>
  );
}
