// src/app/(app)/layout.jsx
import { AppShell } from "@/components/layout/AppShell";
import { requireViewer } from "@/lib/viewer";

export default async function AppLayout({ children }) {
  const { user, setupRequired } = await requireViewer();
  return (
    <AppShell user={user} setupMode={setupRequired}>
      {children}
    </AppShell>
  );
}
