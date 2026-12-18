import { templateSteps } from "@/lib/workflow-templates";
import { requireOwner } from "@/auth";
import WorkflowBuilder from "../workflow-builder";

export const dynamic = "force-dynamic";

export const metadata = { title: "New workflow — Calira" };

const errors: Record<string, string> = {
  name: "Workflow name is required.",
  formId: "Form ID is required.",
  save: "Could not save the workflow. Please try again.",
};

export default async function NewWorkflow({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; template?: string }>;
}) {
  await requireOwner("build");
  const { error, template } = await searchParams;
  return (
    <WorkflowBuilder
      template={templateSteps(template)}
      initialError={error ? errors[error] : undefined}
    />
  );
}
