// src/components/admin/UsersAdmin.jsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ROLES, ROLE_LABELS, canManageRole } from "@/lib/roles";
import { Alert, Badge, Button, Card, ConfirmButton, Field, Input, Modal, Select } from "../ui";

const ONLINE_MS = 5 * 60_000;
const ROLE_TONES = { superadmin: "purple", admin: "blue", user: "slate", readonly: "slate" };

function formatDate(value) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function Status({ user }) {
  if (!user.active) return <Badge tone="red">Disabled</Badge>;
  if (user.invitePending) {
    return user.inviteExpired ? (
      <Badge tone="red">Invite expired</Badge>
    ) : (
      <span title={`Invitation sent ${formatDate(user.inviteSentAt)}`}><Badge tone="amber">Invited</Badge></span>
    );
  }
  if (user.locked) return <Badge tone="amber">Locked</Badge>;
  if (user.lastSeenAt && Date.now() - new Date(user.lastSeenAt).getTime() < ONLINE_MS) return <Badge tone="green">Online</Badge>;
  return <span className="text-xs text-slate-500">Last login {formatDate(user.lastLoginAt)}</span>;
}

function UserForm({ viewer, user, companies, defaultCompanyId, onSaved, onClose }) {
  const isNew = !user;
  const isSelf = user?.id === viewer.id;
  const assignable = ROLES.filter((r) => canManageRole(viewer.role, r));
  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    password: "",
    confirm: "",
    signIn: "invite", // new users: "invite" (they choose a password) or "password" (set it here)
    role: user?.role ?? "user",
    companyId: user?.company?.id ?? defaultCompanyId ?? companies[0]?.id ?? "",
    active: user?.active ?? true,
    allLocations: user?.locationAccess?.all ?? true,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const isSuper = viewer.role === "superadmin";

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const settingPassword = !isNew || form.signIn === "password";
    if (settingPassword && form.password !== form.confirm) return setError("The passwords don't match");
    if (isNew && form.signIn === "password" && !form.password) return setError("Set a password for the new user");

    const body = {
      name: form.name,
      email: form.email,
      locationAccess: { all: form.allLocations, locations: user?.locationAccess?.locations ?? [] },
    };
    if (settingPassword && form.password) body.password = form.password;
    if (!isSelf) {
      body.role = form.role;
      if (!isNew) body.active = form.active;
      if (isSuper && form.role !== "superadmin") body.companyId = form.companyId;
    }

    setLoading(true);
    try {
      if (isNew) onSaved(await api("/api/users", { method: "POST", body }));
      else onSaved(await api(`/api/users/${user.id}`, { method: "PATCH", body }));
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Modal
      open
      title={isNew ? "Add user" : "Edit user"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="user-form" loading={loading}>Save</Button>
        </>
      }
    >
      <form id="user-form" onSubmit={onSubmit} className="space-y-4">
        <Alert>{error}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input value={form.name} onChange={set("name")} required autoFocus /></Field>
          <Field label="Email" hint="Used to sign in">
            <Input type="email" value={form.email} onChange={set("email")} required autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </Field>
        </div>
        {isNew && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-slate-700">Password</legend>
            {[
              ["invite", "Email an invitation", "They get a link to choose their own password. The link works for 7 days."],
              ["password", "Set a password now", "They get an email that their account is ready. You give them the password yourself."],
            ].map(([value, label, hint]) => (
              <label key={value} className={`flex cursor-pointer gap-3 rounded-md p-3 ring-1 ${form.signIn === value ? "bg-brand-50 ring-brand-500" : "ring-slate-200 hover:bg-slate-50"}`}>
                <input type="radio" name="signIn" value={value} checked={form.signIn === value} onChange={set("signIn")} className="mt-0.5 size-4 accent-brand-600" />
                <span>
                  <span className="block text-sm font-medium text-slate-900">{label}</span>
                  <span className="block text-xs text-slate-500">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {(!isNew || form.signIn === "password") && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={isNew ? "Password" : "New password"} hint={isNew ? "At least 10 characters" : "Leave blank to keep"}>
              <Input type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />
            </Field>
            <Field label="Confirm password">
              <Input type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
            </Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" hint={isSelf ? "You can't change your own role" : undefined}>
            <Select value={form.role} onChange={set("role")} disabled={isSelf}>
              {(isSelf ? [user.role] : assignable).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </Select>
          </Field>
          {isSuper && form.role !== "superadmin" && (
            <Field label="Company">
              <Select value={form.companyId} onChange={set("companyId")} disabled={isSelf}>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          )}
        </div>
        {(form.role === "superadmin" || form.role === "admin") && (
          <p className="text-xs text-slate-500">This role must set up two-factor authentication at first sign-in.</p>
        )}
        <div className="space-y-2 border-t border-slate-200 pt-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.allLocations} onChange={set("allLocations")} className="size-4 rounded border-slate-300" />
            Can access all locations
          </label>
          {!form.allLocations && (
            <p className="pl-6 text-xs text-slate-500">Choosing specific locations arrives with the Company module.</p>
          )}
          {!isNew && !isSelf && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!form.active} onChange={(e) => setForm({ ...form, active: !e.target.checked })} className="size-4 rounded border-slate-300" />
              Disabled
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}

function RowActions({ user: u, viewer, onAction, onEdit }) {
  const self = u.id === viewer.id;
  if (!self && !canManageRole(viewer.role, u.role)) return null;
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Button size="sm" variant="secondary" onClick={() => onEdit(u)}>Edit</Button>
      {!self && u.invitePending && u.active && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onAction(() => api(`/api/users/${u.id}/invite`, { method: "POST" }), null)}
        >
          Resend invite
        </Button>
      )}
      {!self && u.twoFactorEnabled && (
        <ConfirmButton
          size="sm"
          confirmLabel="Confirm reset"
          onConfirm={() => onAction(() => api(`/api/users/${u.id}/reset-2fa`, { method: "POST" }), `Two-factor reset for ${u.name}. They'll set it up again at next sign-in.`)}
        >
          Reset 2FA
        </ConfirmButton>
      )}
      {!self && (
        <ConfirmButton
          size="sm"
          confirmLabel="Confirm delete"
          onConfirm={() => onAction(() => api(`/api/users/${u.id}`, { method: "DELETE" }), `${u.name} was deleted.`)}
        >
          Delete
        </ConfirmButton>
      )}
    </div>
  );
}

export function UsersAdmin({ viewer }) {
  const isSuper = viewer.role === "superadmin";
  const [users, setUsers] = useState([]);
  const [license, setLicense] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [companyFilter, setCompanyFilter] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | user
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (companyFilter) params.set("company", companyFilter);
      if (q.trim()) params.set("q", q.trim());
      const data = await api(`/api/users?${params}`);
      setUsers(data.users);
      setLicense(data.license);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [companyFilter, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (isSuper) api("/api/companies").then((d) => setCompanies(d.companies)).catch(() => {});
  }, [isSuper]);

  /** Tells the admin whether the account email went out. */
  function reportEmail(email, prefix) {
    const say = (...parts) => parts.filter(Boolean).join(" ");
    if (!email) return setNotice(prefix);
    if (email.sent) {
      setNotice(
        email.kind === "invite"
          ? say(prefix, `An invitation was emailed to ${email.to}.`)
          : say(prefix, `${email.to} was emailed that the account is ready. Give them the password yourself.`)
      );
    } else {
      setWarning(
        say(prefix, `The email to ${email.to} couldn't be sent: ${email.error}.`, email.kind === "invite" && "Use Resend invite once that's fixed.")
      );
    }
  }

  async function action(fn, message) {
    setError("");
    setNotice("");
    setWarning("");
    try {
      const result = await fn();
      if (result?.email) reportEmail(result.email, message ?? "");
      else setNotice(message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const noLicenses = license && license.available === 0;
  const canAdd = !noLicenses;

  return (
    <Card
      title="Manage users"
      description={
        license
          ? `${users.length} registered user${users.length === 1 ? "" : "s"} · ${license.used} of ${license.max} licenses used${license.company && isSuper ? ` (${license.company})` : ""}`
          : `${users.length} registered user${users.length === 1 ? "" : "s"}`
      }
      actions={
        <>
          <Button variant="secondary" onClick={load}>Refresh</Button>
          <Button onClick={() => setEditing("new")} disabled={!canAdd} title={noLicenses ? "No available licenses" : undefined}>
            Add user
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <Input type="search" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:max-w-xs" />
        {isSuper && (
          <Select value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)} className="w-full sm:max-w-xs">
            <option value="">All companies</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        )}
      </div>

      <div className="space-y-3">
        <Alert>{error}</Alert>
        <Alert tone="success">{notice}</Alert>
        <Alert tone="warning">{warning}</Alert>
        {noLicenses && <Alert tone="info">All licenses are in use. Disable a user, or ask Swissnor for more licenses.</Alert>}
      </div>

      <ul className="mt-3 divide-y divide-slate-100 md:hidden">
        {users.map((u) => (
          <li key={u.id} className="py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-slate-900">
                  {u.name} {u.id === viewer.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
                </div>
                <div className="truncate text-sm text-slate-500">
                  {u.email}
                </div>
                {isSuper && u.company?.name && <div className="text-xs text-slate-500">{u.company.name}</div>}
              </div>
              <Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role]}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {u.twoFactorEnabled ? <Badge tone="green">2FA on</Badge> : <Badge>2FA off</Badge>}
              <Status user={u} />
            </div>
            <div className="mt-3">
              <RowActions user={u} viewer={viewer} onAction={action} onEdit={setEditing} />
            </div>
          </li>
        ))}
        {!loading && users.length === 0 && <li className="py-8 text-center text-slate-500">No users found.</li>}
      </ul>

      <div className="-mx-5 mt-3 hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-2">Name</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Role</th>
              {isSuper && <th className="px-3 py-2">Company</th>}
              <th className="px-3 py-2">2FA</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-5 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const self = u.id === viewer.id;
              return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-medium text-slate-900">
                    {u.name} {self && <span className="text-xs font-normal text-slate-400">(you)</span>}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{u.email}</td>
                  <td className="px-3 py-2.5"><Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role]}</Badge></td>
                  {isSuper && <td className="px-3 py-2.5 text-slate-600">{u.company?.name ?? "—"}</td>}
                  <td className="px-3 py-2.5">{u.twoFactorEnabled ? <Badge tone="green">On</Badge> : <Badge>Off</Badge>}</td>
                  <td className="px-3 py-2.5"><Status user={u} /></td>
                  <td className="px-5 py-2.5">
                    <RowActions user={u} viewer={viewer} onAction={action} onEdit={setEditing} />
                  </td>
                </tr>
              );
            })}
            {!loading && users.length === 0 && (
              <tr><td colSpan={isSuper ? 7 : 6} className="px-5 py-8 text-center text-slate-500">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <UserForm
          viewer={viewer}
          user={editing === "new" ? null : editing}
          companies={companies}
          defaultCompanyId={companyFilter || undefined}
          onClose={() => setEditing(null)}
          onSaved={(result) => {
            setNotice("");
            setWarning("");
            if (editing === "new") reportEmail(result?.email, `${result?.user?.name ?? "User"} was added.`);
            else setNotice("User saved.");
            setEditing(null);
            load();
          }}
        />
      )}
    </Card>
  );
}
