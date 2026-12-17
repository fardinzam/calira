import Link from "next/link";
import type { Run, RunSummary } from "@/lib/runs";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Los_Angeles",
  timeZoneName: "short",
});
export function RunTime({ date }: { date: Date }) {
  return <time dateTime={date.toISOString()}>{timeFormat.format(date)}</time>;
}

export function stateLabel(state: string) {
  const words = state.replaceAll("_", " ");
  return words[0].toUpperCase() + words.slice(1);
}

export function runOutcome(run: RunSummary | Run) {
  if ("detectionOnly" in run && run.detectionOnly) return "Detection history";
  if ("uncertain" in run && run.uncertain) return "Uncertain outcome";
  return stateLabel(run.state);
}

export default function RunList({ runs }: { runs: (Run | RunSummary)[] }) {
  if (!runs.length)
    return (
      <p className="rounded-lg border border-[#e8e2da] bg-white p-6 text-sm text-[#625b65]">
        No responses detected yet.
      </p>
    );
  return (
    <ul className="divide-y divide-[#e8e2da] overflow-hidden rounded-lg border border-[#e8e2da] bg-white">
      {runs.map((run) => {
        const review =
          run.state === "failed" || run.state === "partially_failed";
        return (
          <li key={run.id} className="p-5">
            <Link
              href={`/runs/${run.id}`}
              className="flex flex-wrap items-center justify-between gap-3 hover:text-[#626A2A]"
            >
              <div className="min-w-0">
                <h2 className="font-medium break-words">
                  {"workflowName" in run ? run.workflowName : "Workflow run"}
                </h2>
                <p className="mt-1 text-xs text-[#625b65]">
                  Submitted <RunTime date={run.lastSubmittedTime} />
                </p>
              </div>
              <span
                className={`rounded px-2 py-1 text-xs font-medium ${review ? "bg-[#fae8d8] text-[#9e481f]" : run.state === "succeeded" ? "bg-[#e9edda] text-[#3c4320]" : "bg-[#f3f0ea] text-[#625b65]"}`}
              >
                <span className="sr-only">State: </span>
                {runOutcome(run)}
              </span>
            </Link>
            <details className="mt-2 text-xs break-all text-[#625b65]">
              <summary className="w-fit cursor-pointer">Identifiers</summary>Run
              ID: {run.id}
              <br />
              Response ID: {run.responseId}
            </details>
          </li>
        );
      })}
    </ul>
  );
}
