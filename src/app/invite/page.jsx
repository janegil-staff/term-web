// src/app/invite/page.jsx
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { InviteForm } from "@/components/auth/InviteForm";

export const metadata = { title: "Choose your password" };

export default function InvitePage() {
  return (
    <AuthCard title="Welcome to TERM" subtitle="Choose a password for your account.">
      <Suspense>
        <InviteForm />
      </Suspense>
    </AuthCard>
  );
}
