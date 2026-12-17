"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle,
  DotsSixVertical,
  ClockCounterClockwise,
  GearSix,
  NotePencil,
  Pulse,
  Play,
  MagnifyingGlass,
  Plus,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from "@phosphor-icons/react";

import {
  workflowSteps,
  readOrderedConfig,
  type WorkflowConfig,
  type FormMetadata,
  compatibleQuestion,
  bareEmail,
} from "@/lib/workflow-config";
import { toggleWorkflow, loadBuilderForm } from "./actions";
type EditableWorkflow = {
  id: string;
  name: string;
  formId: string;
  config: Record<string, unknown> | null;
  enabled: boolean;
};

const emptyConfig: WorkflowConfig = {
  calendarId: "",
  timeZone: "America/Los_Angeles",
  questions: {
    name: "",
    email: "",
    requestType: "",
    requestedDate: "",
    requestedTime: "",
    notes: "",
  },
  filter: { equals: "Consultation" },
  gmail: { subject: "", body: "" },
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function initialConfig(value: Record<string, unknown> | null): WorkflowConfig {
  const selected = value?.questions as Record<string, unknown> | undefined;
  const gmail = value?.gmail as Record<string, unknown> | undefined;
  return {
    ...emptyConfig,
    calendarId: text(value?.calendarId),
    questions: {
      name: text(selected?.name),
      email: text(selected?.email),
      requestType: text(selected?.requestType),
      requestedDate: text(selected?.requestedDate),
      requestedTime: text(selected?.requestedTime),
      notes: text(selected?.notes),
    },
    gmail: { subject: text(gmail?.subject), body: text(gmail?.body) },
  };
}

type Field = { key: string; label: string; placeholder: string };
type Operation = {
  key: string;
  app: string;
  name: string;
  kind: "Trigger" | "Condition" | "Action";
  description: string;
  fields: Field[];
};
type Step = {
  id: string;
  operationKey: string;
  values: Record<string, string>;
};

const operations: Operation[] = [
  {
    key: "forms-new-response",
    app: "Google Forms",
    name: "New response",
    kind: "Trigger",
    description: "Start when a form is submitted",
    fields: [],
  },

  {
    key: "filter",
    app: "Calira",
    name: "Filter",
    kind: "Condition",
    description: "Continue when a value matches",
    fields: [
      {
        key: "questionId",
        label: "Value to check",
        placeholder: "Choose a question",
      },
      { key: "equals", label: "Equals", placeholder: "Ready" },
    ],
  },

  {
    key: "gmail",
    app: "Gmail",
    name: "Send email",
    kind: "Action",
    description: "Send a plain-text email",
    fields: [
      { key: "to", label: "Recipient", placeholder: "Email address" },
      { key: "subject", label: "Subject", placeholder: "Subject" },
      { key: "body", label: "Body", placeholder: "Write an email" },
    ],
  },
  {
    key: "calendar",
    app: "Google Calendar",
    name: "Create event",
    kind: "Action",
    description: "60 minutes · America/Los_Angeles",
    fields: [
      { key: "title", label: "Event title", placeholder: "Event title" },
      { key: "calendarId", label: "Calendar ID", placeholder: "primary" },
      {
        key: "dateQuestionId",
        label: "Date question",
        placeholder: "Choose a date",
      },
      {
        key: "timeQuestionId",
        label: "Time question",
        placeholder: "Choose a time",
      },
      {
        key: "description",
        label: "Description",
        placeholder: "Optional event details",
      },
    ],
  },
];

function initialEditor(workflow?: EditableWorkflow): EditorState {
  const config = workflow?.config;
  const saved = !config
    ? []
    : "version" in config
      ? readOrderedConfig(config, undefined, true).steps
      : workflowSteps(initialConfig(config));
  const trigger = {
    id: "forms",
    operationKey: "forms-new-response",
    values: { formId: workflow?.formId ?? "" },
  };
  return {
    name: workflow?.name ?? "Untitled workflow",
    steps: [
      trigger,
      ...saved.map(({ name, ...values }) => ({
        id: name,
        operationKey: name,
        values,
      })),
    ],
  };
}

const marks: Record<string, [string, string]> = {
  "Google Forms": ["F", "bg-[#7248b9] text-white"],
  Calira: ["◇", "bg-[#e9edda] text-[#4c5420]"],
  Gmail: ["M", "bg-[#fbe9e7] text-[#a63328]"],
  "Google Calendar": ["31", "bg-[#e7efff] text-[#2760b5]"],
};

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#626A2A]";

function operationFor(step: Step) {
  return operations.find((operation) => operation.key === step.operationKey)!;
}

function AppMark({ app }: { app: string }) {
  const [mark, color] = marks[app];
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-md text-xs font-bold ${color}`}
    >
      {mark}
    </span>
  );
}

type EditorState = { name: string; steps: Step[] };
type HistoryEntry = { state: EditorState; label: string };
type RailPanel = "search" | "notes" | "history" | "status" | "settings";

export default function WorkflowBuilder({
  workflow,
  initialError,
}: {
  workflow?: EditableWorkflow;
  initialError?: string;
}) {
  const [editor, setEditor] = useState<EditorState>(() =>
    initialEditor(workflow),
  );
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [future, setFuture] = useState<HistoryEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    workflow ? null : "forms",
  );
  const [railPanel, setRailPanel] = useState<RailPanel | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [insertIndex, setInsertIndex] = useState(1);
  const [modalSearch, setModalSearch] = useState("");
  const [stepSearch, setStepSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [stepNotes, setStepNotes] = useState<Record<string, string>>({});
  const [notedStepIds, setNotedStepIds] = useState<string[]>([]);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [publishStage, setPublishStage] = useState<
    "confirm" | "success" | null
  >(null);
  const [showStatus, setShowStatus] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const publishDialogRef = useRef<HTMLDialogElement>(null);
  const { name, steps } = editor;
  const selectedIndex = steps.findIndex((step) => step.id === selectedId);
  const selectedStep = steps[selectedIndex];
  const selectedOperation = selectedStep ? operationFor(selectedStep) : null;
  const formId = steps[0].values.formId.trim();
  const [metadata, setMetadata] = useState<FormMetadata | null>(null);
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(Boolean(workflow?.formId));
  const questions =
    metadata?.formId === formId
      ? metadata.questions.filter((q) => q.type !== "unsupported")
      : [];
  const [request, setRequest] = useState(
    workflow?.formId ? { id: workflow.formId } : null,
  );
  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    loadBuilderForm(request.id)
      .then((result) => {
        if (cancelled) return;
        setMetadata(result.metadata ?? null);
        if (result.error) setFormError(result.error);
        else if (
          !result.metadata?.questions.some((q) => q.type !== "unsupported")
        )
          setFormError("No supported questions found in this form.");
      })
      .catch(() => {
        if (!cancelled) {
          setMetadata(null);
          setFormError("Could not load questions. Try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [request]);
  function fieldError(step: Step, key: string) {
    const value = step.values[key]?.trim() ?? "";
    if (!value) return key === "description" ? "" : "This field is required.";
    if (key.endsWith("Id") && key !== "calendarId") {
      const type =
        key === "dateQuestionId"
          ? "date"
          : key === "timeQuestionId"
            ? "time"
            : undefined;
      return questions.some(
        (q) => q.id === value && compatibleQuestion(q, type),
      )
        ? ""
        : "Choose a compatible Form question.";
    }
    if (key === "equals" || key === "calendarId") return "";
    const rest = value.replace(/\{\{([^{}]+)\}\}/g, (token, id) =>
      questions.some((q) => q.id === id) ? "" : token,
    );
    if (rest.includes("{{") || rest.includes("}}"))
      return "Replace the missing or invalid Form answer.";
    if (key === "to" && !bareEmail(value) && !/^\{\{[^{}]+\}\}$/.test(value))
      return "Choose one email question or type one address.";
    return "";
  }
  function stepReady(step: Step) {
    if (step.operationKey === "forms-new-response") return questions.length > 0;
    return operationFor(step).fields.every(({ key }) => !fieldError(step, key));
  }
  const firstAction = steps[1]?.operationKey === "filter" ? 2 : 1;
  function choices(index: number) {
    return operations.filter(
      (op) =>
        op.kind !== "Trigger" &&
        !steps.some((step) => step.operationKey === op.key) &&
        (op.key === "filter" ? index === 1 : index >= firstAction),
    );
  }
  const readyCount = steps.filter((step) => stepReady(step)).length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  useEffect(() => {
    const dialog = publishDialogRef.current;
    if (!dialog) return;
    if (publishStage && !dialog.open) dialog.showModal();
    if (!publishStage && dialog.open) dialog.close();
  }, [publishStage]);

  function commit(label: string, next: EditorState) {
    if (workflow?.enabled) return;
    setPast((current) => [...current.slice(-49), { state: editor, label }]);
    setEditor(next);
    setFuture([]);
  }

  function undo() {
    const entry = past.at(-1);
    if (!entry) return;
    setPast(past.slice(0, -1));
    setFuture([{ state: editor, label: entry.label }, ...future]);
    setEditor(entry.state);
    setSelectedId(null);
  }

  function redo() {
    const [entry, ...remaining] = future;
    if (!entry) return;
    setPast([...past, { state: editor, label: entry.label }]);
    setFuture(remaining);
    setEditor(entry.state);
    setSelectedId(null);
  }

  function openAdd(index: number) {
    setInsertIndex(index);

    setModalSearch("");
    setSelectedId(null);
    setModalOpen(true);
  }

  function addOperation(operation: Operation) {
    if (!choices(insertIndex).includes(operation)) return;
    const step: Step = {
      id: crypto.randomUUID(),
      operationKey: operation.key,
      values: operation.key === "calendar" ? { calendarId: "primary" } : {},
    };
    const next = [...steps];
    next.splice(insertIndex, 0, step);
    commit("Added " + operation.name, { ...editor, steps: next });
    setModalOpen(false);
    setSelectedId(step.id);
  }

  function moveStep(id: string, destination: number) {
    const origin = steps.findIndex((step) => step.id === id);
    if (
      origin < firstAction ||
      destination < firstAction ||
      destination >= steps.length ||
      origin === destination
    )
      return;
    const next = [...steps];
    const [moved] = next.splice(origin, 1);
    next.splice(destination, 0, moved);
    commit(`Moved ${operationFor(moved).name}`, { ...editor, steps: next });
  }

  function removeSelected() {
    if (!selectedStep || selectedIndex === 0) return;
    commit(`Removed ${selectedOperation?.name}`, {
      ...editor,
      steps: steps.filter((step) => step.id !== selectedId),
    });
    setSelectedId(null);
  }

  function setField(key: string, value: string) {
    if (!selectedStep) return;
    commit(`Edited ${selectedOperation?.name}`, {
      ...editor,
      steps: steps.map((step) =>
        step.id === selectedId
          ? { ...step, values: { ...step.values, [key]: value } }
          : step,
      ),
    });
  }

  function reset() {
    commit("Reset changes", initialEditor(workflow));
    setSelectedId(null);
    setRailPanel(null);
  }

  const railItems = [
    { key: "search", label: "Search", icon: MagnifyingGlass },
    { key: "notes", label: "Notes", icon: NotePencil },
    { key: "history", label: "History", icon: ClockCounterClockwise },
    { key: "status", label: "Status", icon: Pulse },
    { key: "settings", label: "Settings", icon: GearSix },
  ] as const;
  const modalOperations = choices(insertIndex).filter((operation) =>
    `${operation.app} ${operation.name}`
      .toLowerCase()
      .includes(modalSearch.toLowerCase()),
  );
  const searchedSteps = steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) =>
      `${operationFor(step).app} ${operationFor(step).name}`
        .toLowerCase()
        .includes(stepSearch.toLowerCase()),
    );

  return (
    <main className="flex min-h-svh flex-col bg-[#fffdf9] text-[#211b22]">
      <header className="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e2da] bg-[#fffdf9] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link
            href="/home"
            aria-label="Back to workspace"
            className={`flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-[#f3f0ea] ${focus}`}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <div className="h-6 w-px bg-[#e8e2da]" />
          <div className="min-w-0">
            <label htmlFor="workflow-name" className="sr-only">
              Workflow name
            </label>
            <input
              id="workflow-name"
              name="name"
              value={name}
              onChange={(event) =>
                commit("Renamed workflow", {
                  ...editor,
                  name: event.target.value,
                })
              }
              className={`w-full min-w-0 max-w-[380px] border-b border-transparent bg-transparent text-base font-medium tracking-[-0.02em] outline-none hover:border-[#c9c2b8] focus:border-[#626A2A] sm:text-lg ${focus}`}
            />
            <p className="text-xs text-[#817781]">Workflow builder</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="mr-1 rounded-md border border-[#d8dfbd] bg-[#e9edda] px-2 py-1.5 text-xs font-medium text-[#4c5420]">
            {workflow?.enabled ? "Published" : "Draft"}
          </span>
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            title="Undo"
            aria-label="Undo"
            className={`flex size-9 items-center justify-center rounded-md border border-[#e8e2da] hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
          >
            <ArrowCounterClockwise size={18} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            title="Redo"
            aria-label="Redo"
            className={`flex size-9 items-center justify-center rounded-md border border-[#e8e2da] hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
          >
            <ArrowClockwise size={18} />
          </button>
          <span className="mx-1 hidden h-6 w-px bg-[#e8e2da] sm:block" />
          <button
            type="button"
            disabled
            title="Test runs need a connected workflow"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#e8e2da] px-3 py-2 text-xs font-medium opacity-45 sm:text-sm"
          >
            <Play size={16} aria-hidden="true" />
            Test run
          </button>
          <button
            type="button"
            onClick={() => setPublishStage("confirm")}
            className={`inline-flex items-center gap-1.5 rounded-md bg-[#626A2A] px-3 py-2 text-xs font-medium text-white hover:bg-[#4c5420] sm:text-sm ${focus}`}
          >
            <UploadSimple size={16} aria-hidden="true" />
            Publish
          </button>
        </div>
      </header>

      {initialError && <p role="alert">{initialError}</p>}
      {workflow?.enabled && (
        <form
          action={toggleWorkflow}
          className="flex items-center justify-center gap-4 p-3 text-sm"
        >
          <input type="hidden" name="id" value={workflow.id} />
          <input type="hidden" name="enabled" value="false" />
          Pause before editing. <button className="underline">Pause</button>
        </form>
      )}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav
          aria-label="Builder tools"
          className="z-10 flex shrink-0 items-center justify-around border-b border-[#e8e2da] bg-[#f3f0ea] p-1 sm:w-14 sm:flex-col sm:justify-start sm:gap-1 sm:border-r sm:border-b-0 sm:py-3"
        >
          {railItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setRailPanel(railPanel === key ? null : key)}
              aria-label={label}
              aria-expanded={railPanel === key}
              title={label}
              className={`flex size-10 items-center justify-center rounded-md ${railPanel === key ? "bg-[#e2e7ce] text-[#3c4320]" : "text-[#625b65] hover:bg-[#e8e2da]"} ${focus}`}
            >
              <Icon size={20} aria-hidden="true" />
            </button>
          ))}
        </nav>

        {railPanel && (
          <aside
            aria-label={`${railPanel} panel`}
            className="fixed inset-0 z-30 flex flex-col border-r border-[#e8e2da] bg-[#fffdf9] sm:static sm:w-[286px] sm:shrink-0"
          >
            <div className="flex items-center justify-between border-b border-[#e8e2da] px-5 py-4">
              <h2 className="text-base font-medium capitalize">{railPanel}</h2>
              <button
                type="button"
                onClick={() => setRailPanel(null)}
                aria-label={`Close ${railPanel} panel`}
                className={`rounded-md p-1.5 hover:bg-[#f3f0ea] ${focus}`}
              >
                <X size={19} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {railPanel === "search" && (
                <>
                  <label htmlFor="step-search" className="text-sm font-medium">
                    Find a step
                  </label>
                  <input
                    id="step-search"
                    autoFocus
                    value={stepSearch}
                    onChange={(event) => setStepSearch(event.target.value)}
                    placeholder="App or operation"
                    className={`mt-2 w-full rounded-md border border-[#d9d2c8] px-3 py-2 text-sm ${focus}`}
                  />
                  <div className="mt-5 space-y-1">
                    {searchedSteps.map(({ step, index }) => {
                      const operation = operationFor(step);
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => {
                            // TODO: Center this step on the canvas when navigating from Search.
                            setSelectedId(step.id);
                            setRailPanel(null);
                          }}
                          className={`flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-[#f3f0ea] ${focus}`}
                        >
                          <AppMark app={operation.app} />
                          <span>
                            <span className="block text-sm font-medium">
                              {index === 0 ? "Trigger" : `Step ${index}`}:{" "}
                              {operation.name}
                            </span>
                            <span className="block text-xs text-[#817781]">
                              {operation.app}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {searchedSteps.length === 0 && (
                      <p className="text-sm text-[#625b65]">No steps match.</p>
                    )}
                  </div>
                </>
              )}
              {railPanel === "notes" && (
                <>
                  <p className="text-sm leading-6 text-[#625b65]">
                    Keep notes about this workflow while you work.
                  </p>
                  <label
                    htmlFor="workflow-notes"
                    className="mt-5 block text-sm font-medium"
                  >
                    Workflow notes
                  </label>
                  <textarea
                    id="workflow-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={10}
                    placeholder="Add a reminder for yourself…"
                    className={`mt-2 w-full resize-y rounded-md border border-[#d9d2c8] p-3 text-sm ${focus}`}
                  />
                  <div className="mt-7 border-t border-[#e8e2da] pt-6">
                    <h3 className="text-sm font-medium">Step notes</h3>
                    <p className="mt-1 text-xs leading-5 text-[#817781]">
                      Choose a step to attach a note.
                    </p>
                    <label htmlFor="note-step" className="sr-only">
                      Choose a step for a note
                    </label>
                    <select
                      id="note-step"
                      value=""
                      onChange={(event) => {
                        const id = event.target.value;
                        if (!id) return;
                        setNotedStepIds((current) =>
                          current.includes(id) ? current : [...current, id],
                        );
                        setOpenNoteId(id);
                      }}
                      className={`mt-4 w-full rounded-md border border-[#d9d2c8] bg-white px-3 py-2.5 text-sm ${focus}`}
                    >
                      <option value="">Select a step</option>
                      {steps.map((step, index) => (
                        <option key={step.id} value={step.id}>
                          {index === 0 ? "Trigger" : `Step ${index}`} ·{" "}
                          {operationFor(step).app}: {operationFor(step).name}
                        </option>
                      ))}
                    </select>
                    <div className="mt-4 space-y-2">
                      {notedStepIds.map((id) => {
                        const index = steps.findIndex((step) => step.id === id);
                        if (index < 0) return null;
                        const operation = operationFor(steps[index]);
                        const expanded = openNoteId === id;
                        return (
                          <section
                            key={id}
                            className="rounded-md border border-[#e8e2da] bg-white"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenNoteId(expanded ? null : id)
                              }
                              aria-expanded={expanded}
                              className={`flex w-full items-center justify-between gap-2 px-3 py-3 text-left text-sm font-medium ${focus}`}
                            >
                              <span>
                                {index === 0 ? "Trigger" : `Step ${index}`} ·{" "}
                                {operation.name}
                              </span>
                              <span aria-hidden="true">
                                {expanded ? "−" : "+"}
                              </span>
                            </button>
                            {expanded && (
                              <div className="border-t border-[#e8e2da] p-3">
                                <label
                                  htmlFor={`note-${id}`}
                                  className="sr-only"
                                >
                                  Note for {operation.name}
                                </label>
                                <textarea
                                  id={`note-${id}`}
                                  value={stepNotes[id] ?? ""}
                                  onChange={(event) =>
                                    setStepNotes((current) => ({
                                      ...current,
                                      [id]: event.target.value,
                                    }))
                                  }
                                  rows={5}
                                  placeholder="Add a note for this step…"
                                  className={`w-full resize-y rounded-md border border-[#d9d2c8] p-2.5 text-sm ${focus}`}
                                />
                              </div>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
              {railPanel === "history" && (
                <>
                  <p className="text-sm leading-6 text-[#625b65]">
                    Recent edits in this session.
                  </p>
                  {past.length === 0 ? (
                    <p className="mt-5 text-sm text-[#817781]">No edits yet.</p>
                  ) : (
                    <ol className="mt-5 divide-y divide-[#e8e2da]">
                      {past
                        .slice(-8)
                        .reverse()
                        .map((entry, index) => (
                          <li key={index} className="py-3 text-sm">
                            {entry.label}
                          </li>
                        ))}
                    </ol>
                  )}
                </>
              )}
              {railPanel === "status" && (
                <>
                  <p className="text-sm text-[#625b65]">
                    {readyCount} of {steps.length} steps have their required
                    inputs.
                  </p>
                  <ol className="mt-5 space-y-2">
                    {steps.map((step, index) => {
                      const operation = operationFor(step);
                      const ready = stepReady(step);
                      return (
                        <li key={step.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(step.id);
                              setRailPanel(null);
                            }}
                            className={`flex w-full items-center gap-2 rounded-md border border-[#e8e2da] px-3 py-2.5 text-left text-sm hover:bg-[#f3f0ea] ${focus}`}
                          >
                            {ready ? (
                              <CheckCircle
                                size={18}
                                className="text-[#4c5420]"
                              />
                            ) : (
                              <WarningCircle
                                size={18}
                                className="text-[#9e481f]"
                              />
                            )}
                            <span className="flex-1">
                              {index === 0 ? "Trigger" : `Step ${index}`}:{" "}
                              {operation.name}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-5 text-xs leading-5 text-[#817781]">
                    This checks preview inputs only; it does not connect to
                    apps.
                  </p>
                </>
              )}
              {railPanel === "settings" && (
                <>
                  <p className="text-sm leading-6 text-[#625b65]">
                    Canvas display and editing.
                  </p>
                  <label className="mt-5 flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={showStatus}
                      onChange={(event) => setShowStatus(event.target.checked)}
                      className="accent-[#626A2A]"
                    />
                    Show status on steps
                  </label>
                  <button
                    type="button"
                    onClick={reset}
                    className={`mt-7 rounded-md border border-[#d9d2c8] px-3 py-2 text-sm font-medium hover:bg-[#f3f0ea] ${focus}`}
                  >
                    Reset changes
                  </button>
                  <p className="mt-3 text-xs leading-5 text-[#817781]">
                    Reset can be undone from the top bar.
                  </p>
                </>
              )}
            </div>
          </aside>
        )}

        <section
          aria-label="Workflow canvas"
          onClick={() => setSelectedId(null)}
          className="min-w-0 flex-1 bg-[#f7f5f0]"
          style={{
            backgroundImage:
              "radial-gradient(#ddd9cf 0.8px, transparent 0.8px)",
            backgroundSize: "24px 24px",
          }}
        >
          <div className="mx-auto flex max-w-[650px] flex-col items-center px-5 py-8 sm:px-8 sm:py-12">
            <div className="mb-8 rounded-md border border-[#e8e2da] bg-[#fffdf9] px-3 py-1.5 text-xs text-[#625b65]">
              When this happens, run the steps below
            </div>
            {steps.map((step, index) => {
              const operation = operationFor(step);
              const selected = selectedId === step.id;
              const ready = stepReady(step);
              return (
                <div
                  key={step.id}
                  className="w-full"
                  onDragOver={(event) => {
                    if (index >= firstAction) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    moveStep(event.dataTransfer.getData("text/plain"), index);
                  }}
                >
                  <button
                    type="button"
                    draggable={index >= firstAction && !workflow?.enabled}
                    onDragStart={(event) =>
                      event.dataTransfer.setData("text/plain", step.id)
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedId(step.id);
                    }}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-4 rounded-lg border bg-[#fffdf9] p-4 text-left shadow-[0_2px_10px_rgb(33_27_34_/_5%)] sm:p-5 ${selected ? "border-[#626A2A] ring-2 ring-[#d8dfbd]" : "border-[#d9d2c8] hover:border-[#aeb985]"} ${focus}`}
                  >
                    <span className="text-[#a39a9b]">
                      {index >= firstAction ? (
                        <DotsSixVertical size={19} aria-hidden="true" />
                      ) : (
                        <span className="block w-[19px]" />
                      )}
                    </span>
                    <AppMark app={operation.app} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-[#817781]">
                        {index === 0
                          ? "Trigger"
                          : `${index}. ${operation.kind}`}
                      </span>
                      <span className="mt-1 block truncate text-base font-medium">
                        {operation.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-[#625b65]">
                        {operation.app}
                      </span>
                    </span>
                    {showStatus && (
                      <span
                        className={`flex shrink-0 items-center gap-1 text-xs ${ready ? "text-[#4c5420]" : "text-[#9e481f]"}`}
                      >
                        {ready ? (
                          <CheckCircle size={16} aria-hidden="true" />
                        ) : (
                          <WarningCircle size={16} aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">
                          {ready ? "Ready" : "Set up"}
                        </span>
                      </span>
                    )}
                  </button>
                  <div className="flex flex-col items-center">
                    <span className="h-5 w-px bg-[#aeb985]" />
                    {choices(index + 1).length > 0 && !workflow?.enabled && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openAdd(index + 1);
                        }}
                        aria-label={
                          index === steps.length - 1
                            ? "Add step at end"
                            : `Add step after ${operation.name}`
                        }
                        className={`flex size-7 items-center justify-center rounded-full border border-[#aeb985] bg-[#fffdf9] text-[#626A2A] hover:bg-[#e9edda] ${focus}`}
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    )}
                    {index < steps.length - 1 && (
                      <span className="h-5 w-px bg-[#aeb985]" />
                    )}
                  </div>
                </div>
              );
            })}
            <p className="mt-6 text-center text-xs text-[#817781]">
              Preview only. Saving and running are not connected.
            </p>
          </div>
        </section>

        {selectedStep && selectedOperation && (
          <aside
            aria-label="Step settings"
            className="fixed inset-0 z-20 flex flex-col border-l border-[#e8e2da] bg-[#fffdf9] xl:static xl:w-[340px] xl:shrink-0"
          >
            <div className="flex items-center justify-between border-b border-[#e8e2da] px-5 py-5">
              <div>
                <h2 className="text-base font-medium">Step settings</h2>
                <p className="mt-1 text-xs text-[#817781]">
                  {selectedIndex === 0 ? "Trigger" : `Step ${selectedIndex}`} ·{" "}
                  {selectedOperation.kind}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close step settings"
                className={`rounded-md p-2 hover:bg-[#f3f0ea] ${focus}`}
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">
              <div className="flex items-center gap-3">
                <AppMark app={selectedOperation.app} />
                <div>
                  <p className="text-sm font-medium">{selectedOperation.app}</p>
                  <p className="text-xs text-[#625b65]">
                    {selectedOperation.name}
                  </p>
                </div>
              </div>
              <p className="mt-4 border-b border-[#e8e2da] pb-5 text-sm leading-6 text-[#625b65]">
                {selectedOperation.description}.
              </p>
              {selectedIndex === 0 ? (
                <div className="mt-6 space-y-3 text-sm">
                  <label htmlFor="formId" className="font-medium">
                    Form ID
                  </label>
                  <input
                    id="formId"
                    name="formId"
                    value={steps[0].values.formId}
                    disabled={loading || workflow?.enabled}
                    placeholder="Paste the Google Form ID"
                    onChange={(event) => {
                      setField("formId", event.target.value);
                      setMetadata(null);
                      setFormError("");
                    }}
                    className={`mt-2 w-full rounded-md border border-[#d9d2c8] bg-white px-3 py-2.5 ${focus}`}
                  />
                  <p className="text-xs leading-5 text-[#625b65]">
                    Copy the ID between /d/ and /edit in the Google Forms editor
                    URL.
                  </p>
                  <button
                    type="button"
                    disabled={!formId || loading}
                    onClick={() => {
                      setLoading(true);
                      setFormError("");
                      setRequest({ id: formId });
                    }}
                    className={`w-full rounded-md bg-[#626A2A] px-3 py-2 text-white disabled:opacity-50 ${focus}`}
                  >
                    {loading
                      ? "Loading questions…"
                      : questions.length
                        ? "Refresh questions"
                        : "Load questions"}
                  </button>
                  {formError && (
                    <p role="alert" className="text-[#9e481f]">
                      {formError}
                    </p>
                  )}
                  {questions.length > 0 && (
                    <div>
                      <p role="status" className="font-medium">
                        {questions.length} questions available
                      </p>
                      <ul className="mt-2 divide-y divide-[#e8e2da]">
                        {questions.map((q) => (
                          <li key={q.id} className="py-2 break-words">
                            {q.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-6 space-y-5">
                  <h3 className="text-sm font-medium">Inputs</h3>
                  {selectedOperation.fields.map(
                    ({ key, label, placeholder }) => {
                      const value = selectedStep.values[key] ?? "";
                      const id = selectedStep.id + "-" + key;
                      const select =
                        key === "questionId" ||
                        key === "dateQuestionId" ||
                        key === "timeQuestionId";
                      const type =
                        key === "dateQuestionId"
                          ? "date"
                          : key === "timeQuestionId"
                            ? "time"
                            : undefined;
                      const options = questions.filter((q) =>
                        compatibleQuestion(q, type),
                      );
                      const error = fieldError(selectedStep, key);
                      const props = {
                        id,
                        value,
                        placeholder,
                        disabled: workflow?.enabled,
                        className: `mt-2 w-full rounded-md border border-[#d9d2c8] bg-white px-3 py-2.5 text-sm ${focus}`,
                        onChange: (
                          event: React.ChangeEvent<
                            | HTMLInputElement
                            | HTMLTextAreaElement
                            | HTMLSelectElement
                          >,
                        ) => setField(key, event.target.value),
                      };
                      return (
                        <div key={key}>
                          <label
                            htmlFor={id}
                            className="block text-sm font-medium"
                          >
                            {label}
                            {key !== "description" && (
                              <span className="text-[#9e481f]"> *</span>
                            )}
                          </label>
                          {select ? (
                            <select {...props}>
                              <option value="">{placeholder}</option>
                              {value &&
                                !options.some((q) => q.id === value) && (
                                  <option value={value}>
                                    Question unavailable
                                  </option>
                                )}
                              {options.map((q) => (
                                <option key={q.id} value={q.id}>
                                  {q.title}
                                </option>
                              ))}
                            </select>
                          ) : key === "body" || key === "description" ? (
                            <textarea {...props} rows={4} />
                          ) : (
                            <input {...props} />
                          )}
                          {error && value && !loading && (
                            <p className="mt-1 text-xs text-[#9e481f]">
                              {error}
                            </p>
                          )}
                          {!select &&
                            key !== "calendarId" &&
                            key !== "equals" &&
                            questions.length > 0 && (
                              <select
                                aria-label={"Insert data into " + label}
                                disabled={workflow?.enabled}
                                value=""
                                className={`mt-2 w-full rounded-md bg-[#f3f0ea] p-2 text-xs ${focus}`}
                                onChange={(event) => {
                                  if (event.target.value)
                                    setField(
                                      key,
                                      (key === "to" ? "" : value) +
                                        event.target.value,
                                    );
                                }}
                              >
                                <option value="">Insert Form answer</option>
                                {questions.map((q) => (
                                  <option key={q.id} value={"{{" + q.id + "}}"}>
                                    {q.title}
                                  </option>
                                ))}
                              </select>
                            )}
                          {value.includes("{{") && !error && (
                            <p className="mt-1 text-xs break-words text-[#625b65]">
                              {value.replace(
                                /\{\{([^{}]+)\}\}/g,
                                (_, id) =>
                                  questions.find((q) => q.id === id)?.title ??
                                  "",
                              )}
                            </p>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>
              )}
              {!stepReady(selectedStep) && (
                <p className="mt-6 flex items-start gap-2 rounded-md bg-[#fbf3ed] p-3 text-xs leading-5 text-[#79401f]">
                  <WarningCircle
                    size={17}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  Load Form questions and complete the required inputs.
                </p>
              )}
              {selectedIndex > 0 && (
                <div className="mt-8 border-t border-[#e8e2da] pt-5">
                  <p className="mb-3 text-xs text-[#817781]">
                    Arrange this step
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => moveStep(selectedId!, selectedIndex - 1)}
                      disabled={selectedIndex <= firstAction}
                      className={`inline-flex items-center gap-1 rounded-md border border-[#e8e2da] px-3 py-2 text-xs hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                      Move up
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(selectedId!, selectedIndex + 1)}
                      disabled={
                        selectedIndex < firstAction ||
                        selectedIndex >= steps.length - 1
                      }
                      className={`inline-flex items-center gap-1 rounded-md border border-[#e8e2da] px-3 py-2 text-xs hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                      Move down
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={removeSelected}
                    className={`mt-4 inline-flex items-center gap-2 text-xs font-medium text-[#9e481f] underline underline-offset-4 ${focus}`}
                  >
                    <Trash size={16} aria-hidden="true" />
                    Remove step
                  </button>
                </div>
              )}
            </div>
            <p className="border-t border-[#e8e2da] px-5 py-4 text-xs leading-5 text-[#817781]">
              Preview inputs only. This workflow is not saved or connected to
              apps.
            </p>
          </aside>
        )}
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setModalOpen(false);
        }}
        aria-labelledby="add-step-heading"
        className="m-auto w-[min(760px,calc(100vw-24px))] max-h-[min(680px,calc(100svh-24px))] rounded-xl border border-[#e8e2da] bg-[#fffdf9] p-0 text-[#211b22] shadow-xl backdrop:bg-[#211b22]/55"
      >
        <div className="flex items-center justify-between border-b border-[#e8e2da] px-5 py-4 sm:px-7">
          <div>
            <h2
              id="add-step-heading"
              className="text-xl font-medium tracking-[-0.03em]"
            >
              Add a step
            </h2>
            <p className="mt-1 text-sm text-[#625b65]">
              Choose an available step for this position.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close operation picker"
            className={`rounded-md p-2 hover:bg-[#f3f0ea] ${focus}`}
          >
            <X size={20} />
          </button>
        </div>
        <div className="max-h-[540px] overflow-y-auto p-5 sm:p-7">
          <label className="relative block">
            <MagnifyingGlass
              size={18}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#817781]"
            />
            <span className="sr-only">Search operations</span>
            <input
              autoFocus
              value={modalSearch}
              onChange={(event) => setModalSearch(event.target.value)}
              placeholder="Search apps and operations"
              className={`w-full rounded-md border border-[#d9d2c8] py-3 pr-3 pl-10 text-sm placeholder:text-[#817781] ${focus}`}
            />
          </label>
          {(["Condition", "Action", "Trigger"] as const).map((kind) => {
            const items = modalOperations.filter(
              (operation) => operation.kind === kind,
            );
            if (items.length === 0) return null;
            return (
              <section key={kind} className="mt-7">
                <h3 className="mb-3 text-sm font-medium">
                  {kind === "Action" ? "Actions" : `${kind}s`}
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {items.map((operation) => (
                    <button
                      key={operation.key}
                      type="button"
                      onClick={() => addOperation(operation)}
                      className={`flex items-center gap-3 rounded-md border border-[#e8e2da] bg-white p-3 text-left hover:border-[#aeb985] hover:bg-[#fafbf7] ${focus}`}
                    >
                      <AppMark app={operation.app} />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          {operation.app} · {operation.name}
                        </span>
                        <span className="block text-xs text-[#817781]">
                          {operation.description}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
          {modalOperations.length === 0 && (
            <p className="mt-7 text-sm text-[#625b65]">
              No operations match that search.
            </p>
          )}
        </div>
      </dialog>

      <dialog
        ref={publishDialogRef}
        onClose={() => setPublishStage(null)}
        onClick={(event) => {
          if (event.target === publishDialogRef.current) setPublishStage(null);
        }}
        aria-labelledby="publish-heading"
        className="m-auto w-[min(520px,calc(100vw-24px))] rounded-lg border border-[#e8e2da] bg-[#fffdf9] p-0 text-[#211b22] shadow-xl backdrop:bg-[#211b22]/55"
      >
        {publishStage === "confirm" && (
          <>
            <div className="px-6 pt-6 pb-5 sm:px-7">
              <div className="flex items-start justify-between gap-3">
                <h2
                  id="publish-heading"
                  className="text-xl font-medium tracking-[-0.03em]"
                >
                  Publish workflow
                </h2>
                <button
                  type="button"
                  onClick={() => setPublishStage(null)}
                  aria-label="Close publish dialog"
                  className={`rounded-md p-1.5 hover:bg-[#f3f0ea] ${focus}`}
                >
                  <X size={19} />
                </button>
              </div>
              <p className="mt-4 text-sm leading-6 text-[#625b65]">
                Give this workflow a clear name before publishing. You can edit
                it here.
              </p>
              <div className="mt-5 rounded-md border border-[#e8e2da] bg-[#f3f0ea] p-3">
                <label
                  htmlFor="publish-name"
                  className="block text-xs font-medium"
                >
                  Workflow name
                </label>
                <input
                  id="publish-name"
                  value={name}
                  onChange={(event) =>
                    commit("Renamed workflow", {
                      ...editor,
                      name: event.target.value,
                    })
                  }
                  className={`mt-2 w-full rounded-md border border-[#d9d2c8] bg-white px-3 py-2.5 text-sm ${focus}`}
                />
              </div>
              {readyCount !== steps.length && (
                <p role="alert" className="mt-4 text-sm text-[#9e481f]">
                  Complete all step inputs before previewing publication.
                </p>
              )}
              <p className="mt-4 text-xs leading-5 text-[#817781]">
                This is a frontend preview. Nothing will be saved, published, or
                run.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e8e2da] bg-[#f3f0ea] px-6 py-4 sm:px-7">
              <button
                type="button"
                onClick={() => setPublishStage(null)}
                className={`rounded-md border border-[#d9d2c8] bg-white px-4 py-2 text-sm font-medium hover:bg-[#fffdf9] ${focus}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!name.trim() || readyCount !== steps.length}
                onClick={() => setPublishStage("success")}
                className={`rounded-md bg-[#626A2A] px-4 py-2 text-sm font-medium text-white hover:bg-[#4c5420] disabled:opacity-40 ${focus}`}
              >
                Preview publish
              </button>
            </div>
          </>
        )}
        {publishStage === "success" && (
          <>
            <div className="px-6 pt-6 pb-8 sm:px-7">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle
                    size={25}
                    weight="fill"
                    className="text-[#626A2A]"
                    aria-hidden="true"
                  />
                  <h2
                    id="publish-heading"
                    className="text-xl font-medium tracking-[-0.03em]"
                  >
                    Your workflow is ready
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPublishStage(null)}
                  aria-label="Close publish preview"
                  className={`rounded-md p-1.5 hover:bg-[#f3f0ea] ${focus}`}
                >
                  <X size={19} />
                </button>
              </div>
              <p className="mt-5 text-sm font-medium">{name}</p>
              <div className="mt-5 rounded-md bg-[#f3f0ea] px-5 py-6 text-center text-sm leading-6">
                This workflow would start when{" "}
                <strong>
                  {operationFor(steps[0]).app}: {operationFor(steps[0]).name}
                </strong>{" "}
                occurs.
              </div>
              <p className="mt-5 text-sm leading-6 text-[#625b65]">
                Publication is shown for layout review only. This workflow is
                not saved or turned on.
              </p>
            </div>
            <div className="flex justify-end border-t border-[#e8e2da] bg-[#f3f0ea] px-6 py-4 sm:px-7">
              <Link
                href="/home"
                onClick={() => setPublishStage(null)}
                className={`rounded-md bg-[#626A2A] px-4 py-2 text-sm font-medium text-white hover:bg-[#4c5420] ${focus}`}
              >
                Go to workspace
              </Link>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
