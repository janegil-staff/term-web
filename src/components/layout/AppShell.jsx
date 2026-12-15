// src/components/layout/AppShell.jsx
import Link from "next/link";
import { ROLE_LABELS } from "@/lib/roles";
import { Logo } from "../Logo";
import { LogoutButton } from "./LogoutButton";
import { MainNav } from "./MainNav";

export function AppShell({ user, setupMode = false, children }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="shrink-0">
            <Logo inverted />
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <div className="hidden text-right sm:block">
              <div className="font-medium">{user.name}</div>
              <div className="text-xs text-brand-200">
                {ROLE_LABELS[user.role]}
                {user.company?.name ? ` · ${user.company.name}` : " · All companies"}
              </div>
            </div>
            <LogoutButton />
          </div>
        </div>
        {!setupMode && <MainNav role={user.role} />}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
