// src/app/(app)/page.jsx
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { ROLE_LABELS, hasRole } from "@/lib/roles";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Home" };

const MODULES = [
  ["Company", "Currency, locations, business units, projects and insurers", "/company"],
  ["Strategy", "Risk appetite and strategic objectives", "/strategy"],
  ["Assessment & Treatment", "Risk scenarios, recommendations and treatment plans", "/assessment"],
  ["Incidents", "Register and follow up incidents", "/incidents"],
  ["Financing", "Insurance and risk financing", "/financing"],
  ["Analytics", "Business impact, correlations and Monte Carlo simulation", "/analytics"],
  ["Reporting", "Reports from templates, printable as PDF", "/reporting"],
];

export default async function HomePage() {
  const { user } = await requireViewer();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{user.company?.name ?? "All companies"}</h1>
        <p className="mt-1 text-sm text-slate-500">{user.guest ? "Welcome! You're visiting as a guest." : `Welcome back, ${user.name}.`}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {user.guest ? (
          <Card title="Guest view">
            <p className="text-sm text-slate-600">
              You&apos;re looking around sample data for a made-up company. Open any module to see how TERM works — nothing can
              be changed in guest view.
            </p>
            <p className="mt-3 text-sm text-slate-600">Want to use TERM for your own organisation? Contact Swissnor.</p>
          </Card>
        ) : (
          <Card title="Your account">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Email</dt><dd className="min-w-0 truncate pl-3 font-medium">{user.email}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Role</dt><dd><Badge tone="blue">{ROLE_LABELS[user.role]}</Badge></dd></div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Two-factor</dt>
                <dd>{user.twoFactorEnabled ? <Badge tone="green">Enabled</Badge> : <Badge tone="amber">Off</Badge>}</dd>
              </div>
            </dl>
            {!user.twoFactorEnabled && (
              <Link href="/account/security" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
                Turn on two-factor →
              </Link>
            )}
          </Card>
        )}

        {hasRole(user.role, "admin") && (
          <Card title="Administration" className="md:col-span-2">
            <p className="text-sm text-slate-600">Manage who can sign in, their roles and two-factor status.</p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm font-medium">
              <Link href="/admin/users" className="text-brand-600 hover:underline">Manage users →</Link>
              {user.role === "superadmin" && (
                <Link href="/admin/companies" className="text-brand-600 hover:underline">Manage companies →</Link>
              )}
            </div>
          </Card>
        )}
      </div>

      <Card
        title="Modules"
        description="In the order you usually work: set up the company and your risk appetite, assess and treat risks, learn from incidents, plan financing and analyse what could happen, then report."
      >
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(([name, text, href]) =>
            href ? (
              <li key={name}>
                <Link
                  href={href}
                  className="block h-full rounded-md p-3 ring-1 ring-brand-200 transition hover:bg-brand-50 hover:ring-brand-500"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">{name}</span>
                    <Badge tone="blue">Open →</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{text}</p>
                </Link>
              </li>
            ) : (
              <li key={name} className="rounded-md border border-dashed border-slate-300 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">{name}</span>
                  <Badge>Coming soon</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{text}</p>
              </li>
            )
          )}
        </ul>
      </Card>
    </div>
  );
}
