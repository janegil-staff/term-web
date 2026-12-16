// src/components/admin/SampleDataCard.jsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Alert, Button, Card, Field, Input, Modal } from "../ui";

const ACTION_LABELS = { seed: "Creating", reset: "Resetting", remove: "Removing" };
const DONE_LABELS = { seed: "Sample company created", reset: "Sample company reset with fresh data", remove: "Sample company removed" };
const ROLE_NAMES = { admin: "Admin", user: "User", readonly: "Read only" };

function ConfirmModal({ action, company, onConfirm, onClose }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const matches = text.trim().toLowerCase() === company.name.toLowerCase();
  const isRemove = action === "remove";

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await onConfirm(text.trim());
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title={isRemove ? "Remove sample company" : "Reset sample company"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button type="submit" form="sample-confirm" variant={isRemove ? "danger" : "primary"} loading={loading} disabled={!matches}>
            {isRemove ? "Remove everything" : "Reset"}
          </Button>
        </>
      }
    >
      <form id="sample-confirm" onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <p className="text-sm text-slate-600">
          {isRemove
            ? "This deletes the sample company with its users, scenarios, incidents, analyses and reports."
            : "This deletes the sample company and creates it again with fresh data and dates. Changes anyone made to it are lost."}{" "}
          Real companies are not affected.
        </p>
        <Field label={`Type “${company.name}” to confirm`}>
          <Input value={text} onChange={(e) => setText(e.target.value)} autoFocus autoComplete="off" />
        </Field>
      </form>
    </Modal>
  );
}

/** Superadmin: create, reset or remove the sample company (npm run seed / seed:reset / seed:remove). */
export function SampleDataCard({ onChanged }) {
  const [state, setState] = useState(null); // { company, job, defaultName }
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [starting, setStarting] = useState(false);
  const [confirm, setConfirm] = useState(null); // "reset" | "remove"

  const load = useCallback(async () => {
    try {
      const data = await api("/api/sample-company");
      setState(data);
      setError("");
      return data;
    } catch (err) {
      if (err.status === 404) setHidden(true); // turned off with SAMPLE_DATA_ENABLED=false
      else setError(err.message);
      return null;
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const running = state?.job?.state === "running";

  // Poll while a job runs, then report how it went
  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      const data = await load();
      const job = data?.job;
      if (job && job.state !== "running") {
        if (job.state === "done") setNotice(DONE_LABELS[job.action]);
        else setError(job.error || "Something went wrong");
        onChanged?.();
      }
    }, 1500);
    return () => clearInterval(t);
  }, [running, load, onChanged]);

  const startJob = async (path, method, body) => {
    setError("");
    setNotice("");
    const { job } = await api(path, { method, body });
    setState((s) => ({ ...s, job }));
    setConfirm(null);
  };

  const create = async () => {
    setStarting(true);
    try {
      await startJob("/api/sample-company", "POST", {});
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  if (hidden) return null;

  const company = state?.company;
  const counts = company?.counts;

  return (
    <Card
      title="Sample data"
      description="A demo company with data in every module — for trying TERM, demos and training. Real companies are never changed."
    >
      <div className="space-y-4">
        <Alert>{error}</Alert>
        {notice && !running && <Alert tone="success">{notice}</Alert>}

        {!state && !error && <div className="h-24 animate-pulse rounded-md bg-slate-100" aria-hidden="true" />}

        {running && (
          <div role="status" className="flex items-center gap-3 rounded-md bg-brand-50 px-4 py-3 text-sm text-brand-900 ring-1 ring-brand-100">
            <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
            <span>
              {ACTION_LABELS[state.job.action]} the sample company… This can take up to a minute.
            </span>
          </div>
        )}

        {state && !company && !running && (
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-slate-300 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-600">
              <div className="font-medium text-slate-900">{state.defaultName}</div>
              A logistics company with 5 locations, about 15 risk scenarios, 17 incidents, financing settings, impact analyses,
              correlations and 3 reports.
            </div>
            <Button onClick={create} loading={starting} className="shrink-0">Create sample company</Button>
          </div>
        )}

        {company && (
          <>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div className="font-medium text-slate-900">{company.name}</div>
              <div className="text-xs text-slate-500">Created {formatDate(company.createdAt)}</div>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["Locations", counts.locations],
                ["Scenarios", counts.scenarios],
                ["Incidents", counts.incidents],
                ["Impact analyses", counts.bias],
                ["Correlations", counts.correlations],
                ["Reports", counts.reports],
              ].map(([label, n]) => (
                <div key={label} className="rounded-md bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                  <dt className="truncate text-xs text-slate-500">{label}</dt>
                  <dd className="text-lg font-semibold text-slate-900 tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>

            <div>
              <div className="text-sm font-medium text-slate-700">Sample users</div>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {company.users.map((u) => (
                  <li key={u.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                    {u.name} · <span className="font-mono">{u.email ?? u.username}</span> · {ROLE_NAMES[u.role] ?? u.role}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-slate-500">
                They have no known password. Pick the company in the menu on any page to look around, or set a password on the{" "}
                <Link href="/admin/users" className="text-brand-600 hover:underline">Users</Link> page to sign in as one of them.
              </p>
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Link href={`/assessment?company=${company.id}`} className="text-sm font-medium text-brand-600 hover:underline">
                Open the sample company →
              </Link>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="secondary" onClick={() => setConfirm("reset")} disabled={running}>Reset with fresh data</Button>
                <Button variant="danger" onClick={() => setConfirm("remove")} disabled={running}>Remove</Button>
              </div>
            </div>
          </>
        )}
      </div>

      {confirm && company && (
        <ConfirmModal
          action={confirm}
          company={company}
          onClose={() => setConfirm(null)}
          onConfirm={(text) =>
            confirm === "remove"
              ? startJob("/api/sample-company", "DELETE", { confirm: text })
              : startJob("/api/sample-company/reset", "POST", { confirm: text })
          }
        />
      )}
    </Card>
  );
}
