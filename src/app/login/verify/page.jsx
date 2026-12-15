// src/app/login/verify/page.jsx
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { VerifyForm } from "@/components/auth/VerifyForm";

export const metadata = { title: "Two-factor verification" };

export default function VerifyPage() {
  return (
    <AuthCard title="Two-factor verification" subtitle="Open your authenticator app and enter the current code.">
      <Suspense>
        <VerifyForm />
      </Suspense>
    </AuthCard>
  );
}
