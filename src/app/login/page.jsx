// src/app/login/page.jsx
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthCard title="Sign in" subtitle="Use your login name or email address.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
