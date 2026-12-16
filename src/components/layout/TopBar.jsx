// src/components/layout/TopBar.jsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ROLE_LABELS, hasRole } from "@/lib/roles";
import { Logo } from "../Logo";
import { LogoutButton } from "./LogoutButton";

// Same modules as the old TERM menu. `href: null` = not migrated yet.
const MODULES = [
  { label: "Home", href: "/" },
  { label: "Company", href: "/company" },
  { label: "Strategy", href: "/strategy" },
  { label: "Assessment & Treatment", href: "/assessment" },
  { label: "Incidents", href: "/incidents" },
  { label: "Financing", href: "/financing" },
  { label: "Analytics", href: "/analytics" },
  { label: "Reporting", href: "/reporting" },
];

function isActive(item, pathname) {
  if (!item.href) return false;
  return item.href === "/" ? pathname === "/" : pathname.startsWith(item.match ?? item.href);
}

function MenuIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      {open ? (
        <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function TopBar({ user, setupMode = false }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = [
    ...MODULES,
    ...(hasRole(user.role, "admin") ? [{ label: "Admin", href: "/admin/users", match: "/admin" }] : []),
    { label: "Account", href: "/account/security", match: "/account" },
  ];
  const who = `${user.guest ? "Guest (read only)" : ROLE_LABELS[user.role]}${user.company?.name ? ` · ${user.company.name}` : " · All companies"}`;

  // Close after navigating, on Escape, and when the screen grows past the breakpoint
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const mq = window.matchMedia("(min-width: 1024px)");
    const onResize = () => mq.matches && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 bg-brand-900 text-white">
      {/* Top row: logo · (user + log out on desktop) · (menu button on smaller screens) */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link href="/" className="shrink-0" aria-label="TERM home">
          <Logo inverted />
        </Link>

        <div className="hidden items-center gap-4 text-sm lg:flex">
          <div className="text-right">
            <div className="font-medium">{user.name}</div>
            <div className="text-xs text-brand-200">{who}</div>
          </div>
          <LogoutButton />
        </div>

        {setupMode ? (
          <div className="lg:hidden">
            <LogoutButton />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="-mr-2 rounded-md p-2 text-brand-100 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <MenuIcon open={open} />
          </button>
        )}
      </div>

      {/* Desktop: tab bar */}
      {!setupMode && (
        <nav aria-label="Main" className="hidden border-t border-white/10 bg-brand-700 lg:block">
          <ul className="mx-auto flex max-w-7xl gap-1 px-4">
            {items.map((item) => {
              const active = isActive(item, pathname);
              return (
                <li key={item.label} className="shrink-0">
                  {item.href ? (
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block border-b-2 px-3 py-2.5 text-sm transition-colors ${
                        active ? "border-white font-medium text-white" : "border-transparent text-brand-100 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      title="Being migrated"
                      className="block cursor-not-allowed border-b-2 border-transparent px-3 py-2.5 text-sm text-brand-200/60"
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Phones and tablets: menu panel under the top row */}
      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain border-t border-white/10 bg-brand-900 lg:hidden"
        >
          <nav aria-label="Main" className="mx-auto max-w-7xl px-2 py-2">
            <ul>
              {items.map((item) => {
                const active = isActive(item, pathname);
                return (
                  <li key={item.label}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`block rounded-md px-3 py-3 text-base ${
                          active ? "bg-white/10 font-medium text-white" : "text-brand-100 hover:bg-white/5"
                        }`}
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <span className="flex items-center justify-between rounded-md px-3 py-3 text-base text-brand-200/50">
                        {item.label}
                        <span className="text-xs">Coming soon</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 border-t border-white/10 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="min-w-0">
              <div className="truncate font-medium">{user.name}</div>
              <div className="truncate text-xs text-brand-200">{who}</div>
            </div>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  );
}
