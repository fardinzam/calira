import Image from "next/image";
import { requireOwner, signOut } from "@/auth";
import type { Metadata } from "next";
import Link from "next/link";
import { listWorkflows } from "@/lib/workflows";
import { listRunSummaries, type RunSummary } from "@/lib/runs";
import { readOrderedConfig } from "@/lib/workflow-config";
import { RunTime, runOutcome } from "../runs/run-list";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  ClockCounterClockwise,
  House,
  PlugsConnected,
  Plus,
  SquaresFour,
  Cards,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";

export const metadata: Metadata = { title: "Workspace — Calira" };

const templates = [
  {
    name: "Payment follow-up",
    purpose: "Record a payment and send a customer update",
    apps: ["Stripe", "Google Sheets", "Gmail"],
  },
  {
    name: "New request handoff",
    purpose: "Turn a response into a task and team message",
    apps: ["Google Forms", "Notion", "Slack"],
  },
  {
    name: "Calendar planning",
    purpose: "Create an event from a new planning row",
    apps: ["Google Sheets", "Google Calendar"],
  },
];

const appStyle: Record<string, [string, string]> = {
  Filter: ["◇", "bg-[#e9edda] text-[#4c5420]"],
  Stripe: ["S", "bg-[#635bff] text-white"],
  "Google Sheets": ["S", "bg-[#188038] text-white"],
  Gmail: ["M", "bg-[#fbe9e7] text-[#a63328]"],
  "Google Forms": ["F", "bg-[#7248b9] text-white"],
  Notion: ["N", "bg-[#211b22] text-white"],
  Slack: ["#", "bg-[#4a154b] text-white"],
  "Google Calendar": ["31", "bg-[#e7efff] text-[#2760b5]"],
};

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#626A2A]";

function AppMark({ name }: { name: string }) {
  const [mark, color] = appStyle[name];
  return (
    <span
      title={name}
      aria-label={name}
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-[5px] text-[10px] font-bold ${color}`}
    >
      {mark}
    </span>
  );
}

function ConnectionsView() {
  return (
    <section className="mx-auto max-w-[1260px] px-5 py-10 sm:px-8 lg:px-10">
      <h1 className="text-[clamp(1.8rem,3vw,2.4rem)] font-medium tracking-[-0.045em]">
        Manage connections
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-[#625b65]">
        Manage the app accounts your workflows use.
      </p>
      <div className="mt-8 rounded-lg border border-[#e8e2da] bg-white px-6 py-12 text-center">
        <PlugsConnected
          size={32}
          className="mx-auto text-[#626A2A]"
          aria-hidden="true"
        />
        <h2 className="mt-4 text-lg font-medium">No app connections yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#625b65]">
          Connected accounts will appear here when account authorization is
          available.
        </p>
      </div>
    </section>
  );
}

function TemplatesView() {
  return (
    <section className="mx-auto max-w-[1260px] px-5 py-10 sm:px-8 lg:px-10">
      <h1 className="text-[clamp(1.8rem,3vw,2.4rem)] font-medium tracking-[-0.045em]">
        Templates
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-[#625b65]">
        Starting points for routine work across your apps.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((workflow) => (
          <article
            key={workflow.name}
            className="rounded-lg border border-[#e8e2da] bg-white p-5"
          >
            <div className="flex items-center gap-1.5">
              {workflow.apps.map((app) => (
                <AppMark key={app} name={app} />
              ))}
            </div>
            <h2 className="mt-5 text-lg font-medium">{workflow.name}</h2>
            <p className="mt-2 text-sm leading-6 text-[#625b65]">
              {workflow.purpose}.
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

const appNames = {
  gmail: "Gmail",
  calendar: "Google Calendar",
  sheets: "Google Sheets",
  filter: "Filter",
};
function workflowApps(config: Record<string, unknown> | null) {
  if (!config) return ["Google Forms"];
  if (!("version" in config))
    return ["Google Forms", "Filter", "Google Calendar", "Gmail"];
  const steps = readOrderedConfig(config, undefined, true).steps;
  return ["Google Forms", ...steps.map((step) => appNames[step.name])];
}

function needsReview(run: RunSummary) {
  return (
    run.state === "failed" || run.state === "partially_failed" || run.uncertain
  );
}

async function logout() {
  "use server";
  await requireOwner();
  await signOut({ redirectTo: "/login" });
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireOwner();
  const { view } = await searchParams;
  const dashboard =
    view === "connections" || view === "templates"
      ? null
      : await Promise.all([listWorkflows(), listRunSummaries()]).catch(
          () => null,
        );
  const [workflows, runs] = dashboard ?? [[], []];
  const active = workflows.filter((w) => w.enabled).length;
  const reviewCount = runs.filter(needsReview).length;
  const latest = new Map<string, RunSummary>();
  for (const run of runs)
    if (!latest.has(run.workflowId)) latest.set(run.workflowId, run);
  const activity = runs.slice(0, 5);
  return (
    <main className="min-h-svh bg-[#fffdf9] text-[#211b22]">
      <div className="mx-auto flex min-h-svh max-w-[1600px] flex-col lg:flex-row">
        <aside className="border-b border-[#e8e2da] bg-[#f3f0ea] lg:flex lg:w-[224px] lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between px-5 py-5 lg:px-6 lg:py-7">
            <Link
              href="/"
              aria-label="Calira landing page"
              className={`text-[27px] leading-none font-black tracking-[-0.07em] ${focus}`}
            >
              calira<span className="text-[#626A2A]">.</span>
            </Link>
          </div>
          <nav
            aria-label="Workspace navigation"
            className="flex gap-1 overflow-x-auto px-4 pb-4 text-sm lg:mt-7 lg:flex-col lg:overflow-visible lg:px-3"
          >
            <Link
              href="/home"
              aria-current={!view ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 font-medium ${!view ? "bg-[#e2e7ce] text-[#3c4320]" : "text-[#625b65] hover:bg-[#e8e2da]"} ${focus}`}
            >
              <House size={19} aria-hidden="true" />
              Home
            </Link>
            <Link
              href="/home#workflows"
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-[#625b65] hover:bg-[#e8e2da] hover:text-[#211b22] ${focus}`}
            >
              <SquaresFour size={19} aria-hidden="true" />
              Workflows
            </Link>
            <Link
              href="/home#activity"
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-[#625b65] hover:bg-[#e8e2da] hover:text-[#211b22] ${focus}`}
            >
              <ClockCounterClockwise size={19} aria-hidden="true" />
              Activity
            </Link>
            <Link
              href="/home?view=connections"
              aria-current={view === "connections" ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm ${view === "connections" ? "bg-[#e2e7ce] font-medium text-[#3c4320]" : "text-[#625b65] hover:bg-[#e8e2da] hover:text-[#211b22]"} ${focus}`}
            >
              <PlugsConnected size={19} aria-hidden="true" />
              Manage connections
            </Link>
            <Link
              href="/home?view=templates"
              aria-current={view === "templates" ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm ${view === "templates" ? "bg-[#e2e7ce] font-medium text-[#3c4320]" : "text-[#625b65] hover:bg-[#e8e2da] hover:text-[#211b22]"} ${focus}`}
            >
              <Cards size={19} aria-hidden="true" />
              Templates
            </Link>
          </nav>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-[#e0d9cf] px-5 py-4 lg:block lg:px-6 lg:py-6">
            <Link
              href="/runs"
              className={`inline-flex items-center gap-1 text-sm font-medium text-[#4c5420] underline underline-offset-4 ${focus}`}
            >
              Run history
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <div className="flex min-w-0 items-center gap-2.5 lg:mt-6">
              {user.image ? (
                <Image
                  unoptimized
                  src={user.image}
                  referrerPolicy="no-referrer"
                  alt=""
                  width={34}
                  height={34}
                  className="size-9 rounded-full"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e2e7ce] text-sm font-medium text-[#3c4320]"
                >
                  {(user.name || user.email || "C")[0]}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {user.name || "Workspace owner"}
                </p>
                <p
                  title={user.email ?? undefined}
                  className="truncate text-xs text-[#625b65]"
                >
                  {user.email}
                </p>
              </div>
            </div>
            <form action={logout} className="lg:mt-4">
              <button
                className={`rounded-md border border-[#d9d2c8] bg-[#fffdf9] px-3 py-1.5 text-sm font-medium hover:bg-white lg:w-full ${focus}`}
              >
                Sign out
              </button>
            </form>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex min-h-16 items-center justify-between gap-4 border-b border-[#e8e2da] px-5 sm:px-8 lg:px-10">
            <p className="text-sm font-medium">Workspace</p>
            {!view && (
              <form action="/home" method="get">
                <button
                  className={`rounded-md border border-[#d9d2c8] bg-white px-3 py-1.5 text-sm hover:bg-[#f3f0ea] ${focus}`}
                >
                  Refresh
                </button>
              </form>
            )}
          </header>

          {view === "connections" ? (
            <ConnectionsView />
          ) : view === "templates" ? (
            <TemplatesView />
          ) : !dashboard ? (
            <p role="alert" className="m-8 text-sm text-[#9e481f]">
              The workspace is unavailable. Refresh to try again.
            </p>
          ) : (
            <div className="mx-auto max-w-[1260px] px-5 pb-20 pt-8 sm:px-8 lg:px-10 lg:pt-10">
              <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_330px] xl:gap-9">
                <section
                  id="workflows"
                  aria-labelledby="workflows-heading"
                  className="min-w-0 scroll-mt-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1
                      id="workflows-heading"
                      className="text-[clamp(1.8rem,3vw,2.4rem)] leading-tight font-medium tracking-[-0.045em]"
                    >
                      Your workflows
                    </h1>
                    <Link
                      href="/workflows/new"
                      className={`inline-flex items-center gap-2 rounded-md bg-[#626A2A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#4c5420] ${focus}`}
                    >
                      <Plus size={17} weight="bold" aria-hidden="true" />
                      Create workflow
                    </Link>
                  </div>
                  <div className="mt-7 overflow-hidden rounded-lg border border-[#e8e2da] bg-white">
                    <div className="flex items-center justify-between border-b border-[#e8e2da] bg-[#faf8f4] px-5 py-3 text-xs text-[#625b65]">
                      <span>All workflows</span>
                      <span>{workflows.length} total</span>
                    </div>
                    <div className="divide-y divide-[#e8e2da]">
                      {!workflows.length && (
                        <p className="p-6 text-sm text-[#625b65]">
                          No workflows saved yet. Create a workflow to get
                          started.
                        </p>
                      )}
                      {workflows.map((workflow) => {
                        const status = workflow.enabled
                          ? "Active"
                          : workflow.enabledAt
                            ? "Paused"
                            : "Draft";
                        const apps = workflowApps(workflow.config);
                        const last = latest.get(workflow.id);
                        return (
                          <article
                            key={workflow.id}
                            className="relative grid gap-3 px-5 py-5 hover:bg-[#faf8f4] sm:grid-cols-[minmax(0,1fr)_145px] sm:items-center"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h2 className="min-w-0 font-medium tracking-[-0.015em] break-words">
                                  <Link
                                    href={`/workflows/${workflow.id}`}
                                    className={`after:absolute after:inset-0 ${focus}`}
                                  >
                                    {workflow.name}
                                  </Link>
                                </h2>
                                <span
                                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${workflow.enabled ? "bg-[#e9edda] text-[#3c4320]" : "bg-[#f3f0ea] text-[#625b65]"}`}
                                >
                                  {status}
                                </span>
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                {apps.map((app, index) => (
                                  <span
                                    key={app}
                                    className="flex items-center gap-1.5"
                                  >
                                    {index > 0 && (
                                      <ArrowRight
                                        size={13}
                                        className="text-[#817781]"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <AppMark name={app} />
                                  </span>
                                ))}
                                <span className="ml-2 text-xs text-[#817781]">
                                  {apps.join(" → ")}
                                </span>
                              </div>
                              {workflow.enabled && (
                                <div className="mt-3 text-xs leading-5 text-[#625b65]">
                                  {workflow.lastCheckedAt ? (
                                    <>
                                      Last checked{" "}
                                      <RunTime date={workflow.lastCheckedAt} />
                                    </>
                                  ) : (
                                    "Waiting for the first Forms check"
                                  )}
                                  {workflow.lastError && (
                                    <p className="text-[#9e481f]">
                                      {workflow.lastError}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="text-xs leading-5 text-[#817781] sm:text-right">
                              <span className="block text-[#625b65]">
                                Last run
                              </span>
                              {last ? (
                                <Link
                                  className={`relative text-[#4c5420] hover:underline ${focus}`}
                                  href={`/runs/${last.id}`}
                                >
                                  <RunTime date={last.createdAt} />
                                </Link>
                              ) : (
                                "No runs yet"
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-[#625b65]">
                    The worker checks active Google Forms about once a minute.
                    Refresh to see the latest results.
                  </p>
                </section>

                <div className="space-y-9">
                  <section
                    aria-label="Workspace status"
                    className="rounded-lg border border-[#e8e2da] bg-white"
                  >
                    <h2 className="border-b border-[#e8e2da] px-5 py-3 text-sm font-medium">
                      Workspace status
                    </h2>
                    <dl className="grid grid-cols-3 divide-x divide-[#e8e2da] py-4 text-center">
                      <div>
                        <dt className="text-xs text-[#817781]">Active</dt>
                        <dd className="mt-1 text-xl font-medium">{active}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#817781]">
                          Paused / draft
                        </dt>
                        <dd className="mt-1 text-xl font-medium">
                          {workflows.length - active}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#817781]">Needs review</dt>
                        <dd className="mt-1 text-xl font-medium text-[#9e481f]">
                          {reviewCount}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section
                    id="activity"
                    aria-labelledby="activity-heading"
                    className="scroll-mt-6"
                  >
                    <div className="border-b border-[#e8e2da] pb-4">
                      <h2
                        id="activity-heading"
                        className="text-lg font-medium tracking-[-0.025em]"
                      >
                        Recent activity
                      </h2>
                    </div>
                    <ol className="divide-y divide-[#e8e2da]">
                      {!activity.length && (
                        <li className="py-4 text-sm text-[#625b65]">
                          No runs yet.
                        </li>
                      )}
                      {activity.map((run) => {
                        const warning = needsReview(run);
                        const success = run.state === "succeeded";
                        const Icon = warning
                          ? WarningCircle
                          : success
                            ? CheckCircle
                            : ClockCounterClockwise;
                        return (
                          <li key={run.id}>
                            <Link
                              href={`/runs/${run.id}`}
                              className={`flex gap-3 py-4 hover:bg-[#faf8f4] ${focus}`}
                            >
                              <span
                                className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md ${warning ? "bg-[#fae8d8] text-[#9e481f]" : success ? "bg-[#e9edda] text-[#4c5420]" : "bg-[#f3f0ea] text-[#817781]"}`}
                              >
                                <Icon size={19} aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium break-words">
                                  {run.workflowName}
                                </p>
                                <p className="mt-1 text-sm text-[#625b65]">
                                  {runOutcome(run)}
                                </p>
                                <p className="mt-1 text-xs text-[#817781]">
                                  <RunTime date={run.createdAt} />
                                </p>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                    <Link
                      href="/runs"
                      className={`inline-flex items-center gap-1 text-sm font-medium text-[#4c5420] hover:underline ${focus}`}
                    >
                      View all runs
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </section>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
