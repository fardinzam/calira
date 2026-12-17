"use server";

import { redirect } from "next/navigation";
import { getWorkflow, saveWorkflow, setWorkflowEnabled } from "@/lib/workflows";
import { getFormQuestions } from "@/lib/google/form-metadata";
import {
  hasCompleteWorkflowFields,
  readOrderedConfig,
} from "@/lib/workflow-config";
import { saveBuilderWorkflow } from "./builder-save";

export type SubmittedBuilderInput = {
  id?: string;
  name: string;
  formId: string;
  saveAs: "draft" | "complete";
  calendarId: string;
  questions: {
    name: string;
    email: string;
    requestType: string;
    requestedDate: string;
    requestedTime: string;
    notes: string;
  };
  subject: string;
  body: string;
};

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function safeBuilderError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (
    /^(Pause the workflow|Missing or incompatible Form question|An action is required|Expected an ordered workflow|Invalid placeholder|Gmail recipient|Workflow name is required|Form ID is required|Complete all required fields|Form metadata does not match|.* question does not match|.* question is required|Select a different question|Request type question needs|Calendar ID is required|Provider time zone must|Filter must|Gmail subject is required|Gmail body is required|Gmail subject must|Unknown message placeholder|Invalid message placeholder|Disable the workflow before|Form metadata is required|Workflow not found|Cannot read Form questions|Could not load Form questions|Google authorization expired)/.test(
      message,
    )
  ) {
    return message;
  }
  return "Could not save the workflow. Please try again.";
}

export async function loadBuilderForm(formId: string) {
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
  try {
    if (input?.saveAs !== "draft" && input?.saveAs !== "publish")
      return { error: "Choose Save draft or Publish" };
    const config = readOrderedConfig(input.config, undefined, true);
    const saved = await saveBuilderWorkflow({
      id: stringValue(input.id) || undefined,
      name: stringValue(input.name),
      formId: stringValue(input.formId),
      config,
      saveAs: input.saveAs,
    });
    return { id: saved.id, enabled: saved.enabled };
  } catch (error) {
    return { error: safeBuilderError(error) };
  }
}

export async function pauseCanvas(id: string) {
  try {
    await setWorkflowEnabled(id, false, new Date());
    return { paused: true };
  } catch {
    return { error: "Could not pause the workflow. Please try again." };
  }
}

export async function saveBuilder(input: SubmittedBuilderInput) {
  if (!input || (input.saveAs !== "draft" && input.saveAs !== "complete")) {
    return { error: "Choose Save draft or Save complete workflow" };
  }
  let savedId: string;
  try {
    const saved = await saveBuilderWorkflow({
      id: stringValue(input.id) || undefined,
      name: stringValue(input.name),
      formId: stringValue(input.formId),
      saveAs: input.saveAs,
      config: {
        calendarId: stringValue(input.calendarId),
        timeZone: "America/Los_Angeles",
        questions: {
          name: stringValue(input.questions?.name),
          email: stringValue(input.questions?.email),
          requestType: stringValue(input.questions?.requestType),
          requestedDate: stringValue(input.questions?.requestedDate),
          requestedTime: stringValue(input.questions?.requestedTime),
          notes: stringValue(input.questions?.notes),
        },
        filter: { equals: "Consultation" },
        gmail: {
          subject: stringValue(input.subject),
          body: stringValue(input.body),
        },
      },
    });
    savedId = saved.id;
  } catch (error) {
    return { error: safeBuilderError(error) };
  }
  redirect(`/workflows/${savedId}?saved=${input.saveAs}`);
}

export async function createWorkflow(formData: FormData): Promise<void> {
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
  redirect("/mvp");
}

export async function toggleWorkflow(formData: FormData): Promise<void> {
  const id = formData.get("id");
  const enabled = formData.get("enabled");
  if (
    typeof id !== "string" ||
    !id ||
    (enabled !== "true" && enabled !== "false")
  ) {
    redirect("/mvp?error=update");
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
  if (errorCode) redirect(`/mvp?error=${errorCode}`);
  redirect("/mvp");
}
