// src/components/layout/AppShell.jsx
import { CurrencySync } from "./CurrencySync";
import { GuestBanner } from "./GuestBanner";
import { TopBar } from "./TopBar";

export function AppShell({ user, setupMode = false, children }) {
  return (
    <div className="min-h-dvh">
      <CurrencySync currency={user.company?.currency} />
      <TopBar user={user} setupMode={setupMode} />
      {user.guest && <GuestBanner company={user.company?.name} />}
      <main className="mx-auto max-w-7xl px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-6">{children}</main>
    </div>
  );
}
