// src/app/(app)/account/security/page.jsx
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { TwoFactorPanel } from "@/components/account/TwoFactorPanel";
import { Alert } from "@/components/ui";
import { ROLE_LABELS, mfaRequired } from "@/lib/roles";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Account security" };

export default async function SecurityPage() {
  const { user, setupRequired } = await requireViewer();

  if (user.guest) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Account security</h1>
        <Alert tone="info">
          You&apos;re visiting as a guest, so there is no password or two-factor authentication to manage. Sign in with
          your own account to change these.
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Account security</h1>
        <p className="mt-1 text-sm text-slate-500">Signed in as {user.email}.</p>
      </div>

      {setupRequired && (
        <Alert tone="warning">
          As <strong>{ROLE_LABELS[user.role]}</strong> you need two-factor authentication before you can use TERM. Set it
          up below — it takes about a minute.
        </Alert>
      )}

      <TwoFactorPanel user={user} required={mfaRequired(user.role)} setupMode={setupRequired} />
      {!setupRequired && <ChangePasswordForm />}
    </div>
  );
}
