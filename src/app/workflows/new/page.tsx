import WorkflowBuilder from "../workflow-builder";

export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  name: "Workflow name is required.",
  formId: "Form ID is required.",
  save: "Could not save the workflow. Please try again.",
};

export default async function NewWorkflow({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <WorkflowBuilder initialError={error ? errors[error] : undefined} />;
}
