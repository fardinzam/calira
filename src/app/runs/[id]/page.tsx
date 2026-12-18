import { requireOwner } from "@/auth";
import { RunTime, stateLabel } from "../run-list";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRunDetail } from "@/lib/run-execution";
import { retryGmailAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Run details — Calira" };

export default async function RunDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ retry?: string }>;
}) {
  await requireOwner();
  const { id } = await params;
  const retryResult = (await searchParams)?.retry;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    notFound();
  }
  const run = await getRunDetail(id).catch(() => undefined);
  if (run === undefined)
    return (
      <main className="mx-auto max-w-4xl p-8">
        <Link href="/runs" className="text-[#4c5420] underline">
          Run history
        </Link>
        <p role="alert" className="mt-6">
          Run details are unavailable. Refresh to try again.
        </p>
      </main>
    );
  if (!run) notFound();
  const calendar = run.steps.find((step) => step.name === "calendar");
  const sheets = run.steps.find((step) => step.name === "sheets");
  const gmail = run.steps.find((step) => step.name === "gmail");

  return (
    <main className="min-h-svh bg-[#fffdf9] px-5 py-9 text-[#211b22]">
      <div className="mx-auto max-w-4xl [overflow-wrap:anywhere]">
        <nav className="flex gap-5 text-sm font-medium text-[#4c5420]">
          <Link href="/runs" className="hover:underline">
            ← Run history
          </Link>
          <Link href="/home" className="hover:underline">
            Workspace
          </Link>
        </nav>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <h1 className="min-w-0 text-3xl font-medium tracking-tight">
            {run.workflowName}
          </h1>
          <Link
            href={`/workflows/${run.workflowId}`}
            className="rounded-md bg-[#626A2A] px-4 py-2 text-sm font-medium text-white hover:bg-[#4c5420]"
          >
            Open workflow
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span
            className={`rounded px-2 py-1 font-medium ${run.state.includes("failed") ? "bg-[#fae8d8] text-[#9e481f]" : run.state === "succeeded" ? "bg-[#e9edda] text-[#3c4320]" : "bg-[#f3f0ea] text-[#625b65]"}`}
          >
            {run.detectionOnly ? "Detection history" : stateLabel(run.state)}
          </span>
          <span className="text-[#625b65]">
            Submitted <RunTime date={run.submittedAt} />
          </span>
        </div>
        <details className="mt-3 text-xs break-all text-[#625b65]">
          <summary className="w-fit cursor-pointer">Identifiers</summary>Run ID:{" "}
          {run.id}
          <br />
          Response ID: {run.responseId}
        </details>

        {run.error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {run.error.code}: {run.error.message}
          </p>
        )}

        {retryResult === "warning_required" && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            Acknowledge the duplicate email risk before retrying Gmail.
          </p>
        )}
        {retryResult === "not_allowed" && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            Gmail retry was not queued. Check the current steps.
          </p>
        )}
        {retryResult === "error" && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            Gmail retry could not be queued. Try again later.
          </p>
        )}
        {retryResult === "queued" &&
          run.state === "queued" &&
          gmail?.manualRetry &&
          gmail?.state === "pending" && (
            <p role="status" className="mt-4 text-sm text-green-800">
              Gmail step queued. Calira will retry it when the workflow is
              active.
            </p>
          )}
        {retryResult === "queued" &&
          run.state === "running" &&
          gmail?.manualRetry &&
          gmail.state === "running" && (
            <p role="status" className="mt-4 text-sm text-green-800">
              Gmail step running.
            </p>
          )}
        {run.state === "queued" &&
          !run.workflowEnabled &&
          !run.detectionOnly && (
            <p role="status" className="mt-4 text-sm text-amber-800">
              Paused while workflow is disabled. Queued work will resume when it
              is enabled.
            </p>
          )}
        {calendar?.state === "failed" && (
          <p className="mt-4 text-sm text-gray-700">
            Calendar failed.{" "}
            {gmail?.state === "succeeded"
              ? "Gmail accepted the message for sending."
              : "Check the Calendar step error."}
          </p>
        )}
        {calendar?.state === "uncertain" && (
          <p className="mt-4 text-sm text-gray-700">
            Calendar outcome unresolved. Review the reserved event before taking
            further action. No action can be retried here.
          </p>
        )}
        {run.state === "partially_failed" &&
          calendar?.state === "succeeded" &&
          (gmail?.state === "failed" || gmail?.state === "uncertain") && (
            <p className="mt-4 text-sm text-gray-700">
              Calendar event retained. Check the Gmail step before retrying.
            </p>
          )}
        {run.state === "running" && (
          <p role="status" className="mt-4 text-sm text-gray-700">
            Worker processing this run.
          </p>
        )}

        {run.detectionOnly ? (
          <p className="mt-6 text-sm text-gray-700">
            Detection history. This response has no saved action configuration
            or action steps.
          </p>
        ) : (
          <section className="mt-8">
            <h2 className="text-lg font-semibold">Steps</h2>
            <ol className="mt-3 space-y-3">
              {run.steps.map((step) => (
                <li
                  key={step.name}
                  className="space-y-1 rounded-lg border border-[#e8e2da] bg-white p-5 text-sm text-[#625b65]"
                >
                  <h3 className="mb-2 text-base font-medium text-[#211b22]">
                    {stateLabel(step.name)} · {stateLabel(step.state)}
                  </h3>
                  <p>Attempts: {step.attemptCount}</p>
                  {step.state === "pending" && step.nextAttemptAt && (
                    <p>
                      Retry scheduled for <RunTime date={step.nextAttemptAt} />
                    </p>
                  )}
                  {step.startedAt && (
                    <p>
                      Started: <RunTime date={step.startedAt} />
                    </p>
                  )}
                  {step.finishedAt && (
                    <p>
                      Finished: <RunTime date={step.finishedAt} />
                    </p>
                  )}
                  {step.summary && <p>{step.summary}</p>}
                  {step.error && (
                    <p role="alert" className="text-red-700">
                      {step.error.code}: {step.error.message}
                    </p>
                  )}
                  {step.name === "sheets" && step.externalId && (
                    <p>Updated range: {step.externalId}</p>
                  )}
                  {step.name === "calendar" && step.externalId && (
                    <p>
                      {step.state === "succeeded" ? "Event ID" : "Planned ID"}:{" "}
                      {step.externalId}
                    </p>
                  )}
                  {step.name === "gmail" && step.state === "succeeded" && (
                    <>
                      {step.externalId && <p>Message ID: {step.externalId}</p>}
                      <p>Accepted for sending. Delivery is unconfirmed.</p>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
        {run.gmailRetry !== "none" && gmail && (
          <section className="mt-8 rounded-lg border border-[#e8e2da] bg-white p-5 text-sm">
            <h2 className="text-lg font-semibold">Retry Gmail</h2>
            {run.gmailRetry === "uncertain" ? (
              <p className="mt-2">
                Send outcome uncertain: the previous message may have been sent.
                Retrying Gmail could send a duplicate email.
              </p>
            ) : (
              <p className="mt-2">Gmail step failed.</p>
            )}
            {sheets?.state === "skipped" && (
              <p>Sheets will run after Gmail succeeds.</p>
            )}
            {calendar?.state === "skipped" && (
              <p>Calendar will run after Gmail succeeds.</p>
            )}
            <form action={retryGmailAction.bind(null, run.id)} className="mt-4">
              {run.gmailRetry === "uncertain" && (
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    name="acknowledgeDuplicateRisk"
                    value="yes"
                    required
                  />
                  <span>
                    I understand that retrying Gmail may send a duplicate email.
                  </span>
                </label>
              )}
              <button
                type="submit"
                className="mt-3 rounded-md bg-[#626A2A] px-3 py-2 text-white"
              >
                {run.gmailRetry === "uncertain"
                  ? "Retry Gmail, possibly sending a duplicate"
                  : calendar?.state === "skipped" || sheets?.state === "skipped"
                    ? "Retry Gmail and continue"
                    : "Retry Gmail only"}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
