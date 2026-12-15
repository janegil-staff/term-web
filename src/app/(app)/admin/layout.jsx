// src/app/(app)/admin/layout.jsx
import { redirect } from "next/navigation";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { hasRole } from "@/lib/roles";
import { requireViewer } from "@/lib/viewer";

export default async function AdminLayout({ children }) {
  const { user } = await requireViewer();
  if (!hasRole(user.role, "admin")) redirect("/");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Admin</h1>
        <AdminTabs superadmin={user.role === "superadmin"} />
      </div>
      {children}
    </div>
  );
}
