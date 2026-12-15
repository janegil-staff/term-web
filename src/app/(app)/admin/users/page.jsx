// src/app/(app)/admin/users/page.jsx
import { UsersAdmin } from "@/components/admin/UsersAdmin";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Manage users" };

export default async function UsersPage() {
  const { user } = await requireViewer();
  return <UsersAdmin viewer={user} />;
}
