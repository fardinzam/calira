"use server";

import { requireOwner } from "@/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteUnusedDraft,
  getWorkflow,
  saveWorkflow,
  setWorkflowEnabled,
} from "@/lib/workflows";
import { getFormQuestions } from "@/lib/google/form-metadata";
import {
  hasCompleteWorkflowFields,
  readOrderedConfig,
  type FormMetadata,
} from "@/lib/workflow-config";
import { saveBuilderWorkflow } from "./builder-save";

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function safeBuilderError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (
    /^(Reconnect (Google Forms|Google Sheets|Google Calendar|Gmail) in Manage connections|Pause the workflow|Sheets requires|Missing or incompatible Form question|An action is required|Expected an ordered workflow|Invalid placeholder|Gmail recipient|Workflow name is required|Form ID is required|Complete all required fields|Form metadata does not match|.* question does not match|.* question is required|Select a different question|Request type question needs|Calendar ID is required|Provider time zone must|Filter must|Gmail subject is required|Gmail body is required|Gmail subject must|Unknown message placeholder|Invalid message placeholder|Disable the workflow before|Form metadata is required|Workflow not found|Cannot read Form questions|Could not load Form questions|Google authorization expired)/.test(
      message,
    )
  ) {
    return message;
  }
  return "Could not save the workflow. Please try again.";
}

export async function loadBuilderForm(formId: string) {
  await requireOwner();
  try {
    return { metadata: await getFormQuestions(stringValue(formId).trim()) };
  } catch (error) {
    const message = safeBuilderError(error);
    return {
      error:
        message === "Could not save the workflow. Please try again."
          ? "Could not load Form questions; check Form ID and owner access"
          : message,
    };
  }
}

export async function saveCanvas(input: {
  id?: string;
  name: string;
  formId: string;
  config: unknown;
  saveAs: "draft" | "publish";
}) {
  await requireOwner();
  let metadata: FormMetadata | undefined;
  try {
    if (input?.saveAs !== "draft" && input?.saveAs !== "publish")
      return { error: "Choose Save draft or Publish" };
    const config = readOrderedConfig(input.config, undefined, true);
    const saved = await saveBuilderWorkflow(
      {
        id: stringValue(input.id) || undefined,
        name: stringValue(input.name),
        formId: stringValue(input.formId),
        config,
        saveAs: input.saveAs,
      },
      undefined,
      async (id) => {
        metadata = await getFormQuestions(id);
        return metadata;
      },
    );
    revalidatePath(`/workflows/${saved.id}`);
    return { id: saved.id, enabled: saved.enabled };
  } catch (error) {
    const message = safeBuilderError(error);
    return {
      error: message,
      metadata,
      needsPause: message === "Pause the workflow before editing",
    };
  }
}

export async function pauseCanvas(id: string) {
  await requireOwner();
  try {
    await setWorkflowEnabled(id, false, new Date());
    revalidatePath(`/workflows/${id}`);
    return { paused: true };
  } catch {
    return { error: "Could not pause the workflow. Please try again." };
  }
}

export async function createWorkflow(formData: FormData): Promise<void> {
  await requireOwner();
  try {
    await saveWorkflow({
      name: String(formData.get("name") ?? ""),
      formId: String(formData.get("formId") ?? ""),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Workflow name is required"
    ) {
      redirect("/workflows/new?error=name");
    }
    if (error instanceof Error && error.message === "Form ID is required") {
      redirect("/workflows/new?error=formId");
    }
    redirect("/workflows/new?error=save");
  }
  redirect("/home");
}

export async function toggleWorkflow(formData: FormData): Promise<void> {
  await requireOwner();
  const id = formData.get("id");
  const enabled = formData.get("enabled");
  if (
    typeof id !== "string" ||
    !id ||
    (enabled !== "true" && enabled !== "false")
  ) {
    redirect("/home?error=update");
  }
  let errorCode = "";
  try {
    if (enabled === "true") {
      const workflow = await getWorkflow(id);
      if (!workflow) throw new Error("Workflow not found");
      if (!hasCompleteWorkflowFields(workflow.config)) {
        throw new Error("Workflow configuration is incomplete");
      }
      const metadata = await getFormQuestions(workflow.formId);
      await setWorkflowEnabled(id, true, new Date(), undefined, metadata);
    } else {
      await setWorkflowEnabled(id, false, new Date());
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    errorCode =
      message === "Workflow configuration is incomplete"
        ? "incomplete"
        : /Form questions|Google authorization|GOOGLE_TOKEN_FILE|Missing GOOGLE/.test(
              message,
            )
          ? "form"
          : /question|Consultation|Calendar ID|Gmail|placeholder|Form metadata|Filter/.test(
                message,
              )
            ? "configuration"
            : "update";
  }
  if (errorCode) redirect(`/home?error=${errorCode}`);
  redirect("/home");
}

export async function deleteCanvas(id: string, confirmed: boolean) {
  await requireOwner();
  if (confirmed !== true) return { error: "Confirm deletion first." };
  try {
    if (await deleteUnusedDraft(id)) return { deleted: true };
    return {
      error:
        "Only paused workflows without run history can be deleted. Refresh to check the workflow.",
    };
  } catch {
    return { error: "Could not delete this draft. Try again." };
  }
}
