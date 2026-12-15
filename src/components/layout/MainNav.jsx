// src/components/layout/MainNav.jsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasRole } from "@/lib/roles";

// Same modules as the old TERM menu. `href: null` = not migrated yet.
const MODULES = [
  { label: "Home", href: "/" },
  { label: "Company", href: null },
  { label: "Strategy", href: null },
  { label: "Assessment & Treatment", href: null },
  { label: "Incidents", href: null },
  { label: "Financing", href: null },
  { label: "Analytics", href: null },
  { label: "Reporting", href: null },
];

export function MainNav({ role }) {
  const pathname = usePathname();
  const items = [
    ...MODULES,
    ...(hasRole(role, "admin") ? [{ label: "Admin", href: "/admin/users", match: "/admin" }] : []),
    { label: "Account", href: "/account/security", match: "/account" },
  ];

  return (
    <nav className="border-t border-white/10 bg-brand-700">
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
        {items.map((item) => {
          const active = item.href && (item.href === "/" ? pathname === "/" : pathname.startsWith(item.match ?? item.href));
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
  );
}
