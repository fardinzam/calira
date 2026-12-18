import { Suspense } from "react";
import { googleConnectionStatus } from "@/lib/google/auth";
import Workspace from "./workspace";
import Workflows, { AppMark } from "./workflows";
import { runOutcome } from "../runs/run-list";
import { requireOwner } from "@/auth";

import { listWorkflows } from "@/lib/workflows";
import { listRunSummaries, type RunSummary } from "@/lib/runs";
import { workflowApps, isDisconnected } from "@/lib/google/connections";
import { changeConnection } from "./actions";

async function ConnectionsView({ notice }: { notice?: string }) {
  const { email, status, apps } = await googleConnectionStatus();
  return (
    <section className="max-w-3xl">
      <h1 className="text-[clamp(1.8rem,3vw,2.4rem)] font-medium tracking-[-0.045em]">
        Manage connections
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#625b65]">
        Google permissions for your workflows are separate from your Calira
        sign-in. Disconnecting an app blocks its use in Calira and keeps the
        shared Google authorization. Pause workflows using the app first.
      </p>
      {notice && (
        <p role="alert" className="mt-4 text-sm text-orange-800">
          {notice === "active"
            ? "Pause workflows using this app and wait for running steps to finish."
            : "Could not change this connection. Try again."}
        </p>
      )}
      <div className="mt-8 max-w-2xl divide-y divide-[#e8e2da] rounded-lg border border-[#e8e2da] bg-white">
        <div className="p-5">
          <h2 className="font-medium">Configured Gmail sender</h2>
          <p className="mt-1 text-sm break-all text-[#625b65]">
            {email ?? "No sender configured"}
          </p>
          {status === "reconnect" && (
            <p role="alert" className="mt-4 text-sm leading-6 text-[#9e481f]">
              Reconnect Google. Run{" "}
              <code className="break-all">
                node --env-file=.env.local --import tsx
                scripts/google-authorize.ts
              </code>{" "}
              in the project folder, approve all permissions with that Google
              account, then refresh.
            </p>
          )}
          {status === "unavailable" && (
            <p role="alert" className="mt-4 text-sm leading-6 text-[#9e481f]">
              Google permissions are unavailable. Refresh to try again. If this
              continues, check your internet connection and Google settings.
            </p>
          )}
        </div>
        {await Promise.all(
          apps.map(async ({ name, authorized }) => {
            const disabled = await isDisconnected(name);
            return (
              <div
                key={name}
                className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm"
              >
                <AppMark name={name} />
                {name}
                <span
                  className={
                    "ml-auto text-xs font-medium " +
                    (authorized ? "text-[#4c5420]" : "text-[#9e481f]")
                  }
                >
                  {disabled
                    ? "Disconnected"
                    : status === "unavailable"
                      ? "Unknown"
                      : authorized
                        ? "Authorized"
                        : "Reconnect"}
                </span>
                <form action={changeConnection}>
                  <input type="hidden" name="app" value={name} />
                  <button
                    name="operation"
                    value={disabled ? "connect" : "disconnect"}
                    disabled={!authorized && !disabled}
                    className="rounded-md border border-stone-300 px-3 py-1.5 hover:bg-stone-50 disabled:opacity-50"
                  >
                    {disabled ? "Reconnect" : "Disconnect"}
                  </button>
                </form>
              </div>
            );
          }),
        )}
      </div>
    </section>
  );
}

function needsReview(run: RunSummary) {
  return (
    run.state === "failed" || run.state === "partially_failed" || run.uncertain
  );
}

export async function dashboardPage(view: string, notice?: string) {
  const user = await requireOwner();
  const dashboard =
    view === "home" || view === "favorites"
      ? await Promise.all([listWorkflows(), listRunSummaries()]).catch(
          () => null,
        )
      : null;
  const [workflows, runs] = dashboard ?? [[], []];
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
  return (
    <Workspace view={view} user={user}>
      <main>
        {view === "connections" ? (
          <Suspense
            fallback={<p role="status">Checking Google permissions…</p>}
          >
            <ConnectionsView notice={notice} />
          </Suspense>
        ) : !dashboard && view !== "templates" ? (
          <p role="alert">
            The workspace is unavailable. Refresh to try again.
          </p>
        ) : (
          <Workflows
            key={view}
            view={view}
            latest={
              runs[0]
                ? {
                    id: runs[0].id,
                    name: runs[0].workflowName,
                    outcome: runOutcome(runs[0]),
                  }
                : undefined
            }
            reviewCount={runs.filter(needsReview).length}
            rows={workflows
              .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
              .map((w) => ({
                id: w.id,
                name: w.name,
                status: w.enabled ? "Active" : w.enabledAt ? "Paused" : "Draft",
                apps: workflowApps(w.config),
                modified: date.format(w.updatedAt),
                checked: w.enabled
                  ? w.lastCheckedAt
                    ? "Last checked " + w.lastCheckedAt.toISOString()
                    : "Waiting for the first Forms check"
                  : "",
                error: w.enabled ? w.lastError : null,
              }))}
          />
        )}
      </main>
    </Workspace>
  );
}
