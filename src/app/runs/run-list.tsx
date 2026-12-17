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

export default function RunList({ runs }: { runs: Run[] }) {
  if (runs.length === 0) {
    return (
      <p className="mt-3 text-sm text-gray-700">No responses detected yet.</p>
    );
  }

  return (
    <ul className="mt-3 space-y-3">
      {runs.map((run) => (
        <li key={run.id} className="rounded border border-gray-300 p-4 text-sm">
          <p>
            Run ID:{" "}
            <Link href={`/runs/${run.id}`} className="underline">
              {run.id}
            </Link>
          </p>
          <p>Response ID: {run.responseId}</p>
          <p>
            Submitted:{" "}
            <time dateTime={run.lastSubmittedTime.toISOString()}>
              {run.lastSubmittedTime.toISOString()}
            </time>
          </p>
          <p>
            State: {run.state[0].toUpperCase()}
            {run.state.slice(1).replaceAll("_", " ")}
          </p>
        </li>
      ))}
    </ul>
  );
}
