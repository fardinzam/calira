import { requireOwner } from "@/auth";
import Link from "next/link";
import { listRunSummaries } from "@/lib/runs";
import RunList from "./run-list";
export const dynamic = "force-dynamic";
export const metadata = { title: "Run history — Calira" };

export default async function RunsPage() {
  await requireOwner();
  const runs = await listRunSummaries().catch(() => null);
  return (
    <main className="min-h-svh bg-[#fffdf9] px-5 py-9 text-[#211b22]">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/home"
          className="text-sm font-medium text-[#4c5420] hover:underline"
        >
          ← Workspace
        </Link>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-medium tracking-tight">Run history</h1>
          <form action="/runs" method="get">
            <button className="rounded-md border border-[#d9d2c8] px-3 py-2 text-sm hover:bg-[#f3f0ea]">
              Refresh
            </button>
          </form>
        </div>
        <p className="mt-3 mb-6 text-sm leading-6 text-[#625b65]">
          Queued runs are waiting to start. Detection history shows earlier
          responses that had no saved actions.
        </p>
        {runs ? (
          <RunList runs={runs} />
        ) : (
          <p role="alert">Run history is unavailable. Refresh to try again.</p>
        )}
      </div>
    </main>
  );
}
