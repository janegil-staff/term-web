// src/components/admin/AdminTabs.jsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminTabs({ superadmin }) {
  const pathname = usePathname();
  const tabs = [
    { href: "/admin/users", label: "Users" },
    ...(superadmin ? [{ href: "/admin/companies", label: "Companies" }] : []),
  ];
  return (
    <div className="inline-flex rounded-md bg-white p-1 shadow-sm ring-1 ring-slate-200">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            pathname.startsWith(t.href) ? "bg-brand-600 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
