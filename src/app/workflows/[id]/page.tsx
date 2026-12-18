import { requireOwner } from "@/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkflow } from "@/lib/workflows";
import WorkflowBuilder from "../workflow-builder";
export const metadata = { title: "Workflow editor — Calira" };
export const dynamic = "force-dynamic";
export default async function EditWorkflow({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOwner();
  const { id } = await params;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) notFound();
  const workflow = await getWorkflow(id).catch(() => undefined);
  if (workflow === undefined)
    return (
      <main className="mx-auto max-w-4xl p-8">
        <Link href="/home" className="text-[#4c5420] underline">
          ← Workspace
        </Link>
        <p role="alert" className="mt-6">
          This workflow is unavailable. Refresh to try again.
        </p>
      </main>
    );
  if (!workflow) notFound();
  return (
    <WorkflowBuilder
      key={id}
      workflow={{
        id,
        name: workflow.name,
        formId: workflow.formId,
        config: workflow.config,
        enabled: workflow.enabled,
        hasRuns: workflow.hasRuns,
      }}
    />
  );
}
