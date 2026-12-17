"use client";

import { useEffect, useRef, useState } from "react";
import {
  TransformWrapper,
  TransformComponent,
  type ReactZoomPanPinchContentRef,
} from "react-zoom-pan-pinch";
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
  MagnifyingGlass,
  Plus,
  Minus,
  CornersOut,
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
import {
  deleteCanvas,
  saveCanvas,
  pauseCanvas,
  loadBuilderForm,
} from "./actions";
type EditableWorkflow = {
  id: string;
  name: string;
  formId: string;
  config: Record<string, unknown> | null;
  enabled: boolean;
  hasRuns: boolean;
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
  columns?: string[];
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
    key: "sheets",
    app: "Google Sheets",
    name: "Create spreadsheet row",
    kind: "Action",
    description: "Append a row in column order",
    fields: [
      {
        key: "spreadsheetId",
        label: "Spreadsheet ID",
        placeholder: "ID between /d/ and /edit",
      },
      { key: "tab", label: "Sheet tab", placeholder: "Leads" },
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
      ...saved.map((step): Step => {
        if (step.name === "sheets")
          return {
            id: step.name,
            operationKey: step.name,
            values: { spreadsheetId: step.spreadsheetId, tab: step.tab },
            columns: step.values.length ? step.values : [""],
          };
        const { name, ...values } = step;
        return { id: name, operationKey: name, values };
      }),
    ],
  };
}

const marks: Record<string, [string, string]> = {
  "Google Forms": ["F", "bg-[#7248b9] text-white"],
  Calira: ["◇", "bg-[#e9edda] text-[#4c5420]"],
  "Google Sheets": ["S", "bg-green-100 text-green-800"],
  Gmail: ["M", "bg-[#fbe9e7] text-[#a63328]"],
  "Google Calendar": ["31", "bg-[#e7efff] text-[#2760b5]"],
};

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#626A2A]";

function operationFor(step: Step) {
  const operation = operations.find(
    (operation) => operation.key === step.operationKey,
  )!;
  if (!step.columns) return operation;
  return {
    ...operation,
    fields: [
      ...operation.fields,
      ...step.columns.map((_, index) => ({
        key: "column-" + index,
        label: "Column " + (index + 1),
        placeholder: "Enter a value or insert a Form answer",
      })),
    ],
  };
}

function fieldValue(step: Step, key: string) {
  return key.startsWith("column-")
    ? (step.columns?.[Number(key.slice(7))] ?? "")
    : (step.values[key] ?? "");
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
  const [enabled, setEnabled] = useState(workflow?.enabled ?? false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(editor);
  const [error, setError] = useState(initialError ?? "");
  const [notice, setNotice] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const locked = enabled || busy;

  const [showStatus, setShowStatus] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const publishDialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    function dismiss(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !dialogRef.current?.open &&
        !publishDialogRef.current?.open
      )
        setSelectedId(null);
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [selectedId]);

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
  function fieldError(step: Step, key: string, available = questions) {
    const value = fieldValue(step, key).trim();
    if (!value) return key === "description" ? "" : "This field is required.";
    if (key === "spreadsheetId")
      return /^[a-zA-Z0-9_-]+$/.test(value)
        ? ""
        : "Enter the spreadsheet ID only.";
    if (key === "tab") return "";
    if (key.endsWith("Id") && key !== "calendarId") {
      const type =
        key === "dateQuestionId"
          ? "date"
          : key === "timeQuestionId"
            ? "time"
            : undefined;
      return available.some(
        (q) => q.id === value && compatibleQuestion(q, type),
      )
        ? ""
        : "Choose a compatible Form question.";
    }
    if (key === "subject" && /[\r\n]/.test(value)) return "Use a single line.";
    if (key === "equals" || key === "calendarId") return "";
    const rest = value.replace(/\{\{([^{}]+)\}\}/g, (token, id) =>
      available.some((q) => q.id === id) ? "" : token,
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

  function checkInputs(publish: boolean, available = questions) {
    setShowErrors(publish);
    setNotice("");
    if (!name.trim()) {
      setError("Enter a workflow name.");
      setSelectedId(null);
      document.getElementById("workflow-name")?.focus();
      return false;
    }
    if (!formId || (publish && !available.length)) {
      setSelectedId("forms");
      setError(
        formId ? "Load questions before publishing." : "Enter a Form ID.",
      );
      return false;
    }
    if (publish) {
      if (steps.length <= firstAction) {
        setSelectedId(null);
        setError("Add Gmail, Sheets or Calendar before publishing.");
        return false;
      }
      for (const step of steps.slice(1)) {
        const field = operationFor(step).fields.find((f) =>
          fieldError(step, f.key, available),
        );
        if (field) {
          setSelectedId(step.id);
          setError(
            operationFor(step).name +
              " · " +
              field.label +
              " — " +
              fieldError(step, field.key, available),
          );
          return false;
        }
      }
    }
    setError("");
    return true;
  }

  async function save(saveAs: "draft" | "publish") {
    if (locked || !checkInputs(saveAs === "publish")) return;
    let navigating = false;
    setBusy(true);
    try {
      const config = {
        version: 2,
        steps: steps.slice(1).map((step) => ({
          name: step.operationKey,
          ...step.values,
          ...(step.columns ? { values: step.columns } : {}),
        })),
      };
      const result = await saveCanvas({
        id: workflow?.id,
        name,
        formId,
        saveAs,
        config,
      });
      if (!result.id) {
        if (result.needsPause) setEnabled(true);
        if (result.metadata) {
          setMetadata(result.metadata);
          if (
            !checkInputs(
              true,
              result.metadata.questions.filter((q) => q.type !== "unsupported"),
            )
          )
            return;
        }
        setError(result.error ?? "Could not save this workflow.");
        return;
      }
      if (!workflow) {
        window.location.replace("/workflows/" + result.id);
        navigating = true;
        return;
      }
      setEnabled(result.enabled);
      setSaved(editor);
      setNotice(result.enabled ? "Workflow published" : "Draft saved");
      setShowErrors(false);
      setSelectedId(null);
    } catch {
      setError("Could not confirm the save. Check your connection.");
    } finally {
      if (!navigating) setBusy(false);
    }
  }
  async function deleteDraft() {
    if (!workflow || locked || workflow.hasRuns) return;
    if (
      !window.confirm(
        "Delete the draft “" + saved.name + "”? This cannot be undone.",
      )
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const result = await deleteCanvas(workflow.id, true);
      if (result.deleted) {
        window.location.replace("/home");
        return;
      }
      setError(result.error ?? "Could not delete this draft.");
    } catch {
      setError("Could not confirm deletion. Refresh to check.");
    }
    setBusy(false);
  }
  async function pause() {
    if (!workflow || busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await pauseCanvas(workflow.id);
      if (result.error) setError(result.error);
      else {
        setEnabled(false);
        setNotice("Paused. Edit and publish to resume.");
      }
    } catch {
      setError("Could not confirm the pause. Refresh to check.");
    } finally {
      setBusy(false);
    }
  }

  function commit(label: string, next: EditorState) {
    if (locked) return;
    setError("");
    setNotice("");
    setPast((current) => [...current.slice(-49), { state: editor, label }]);
    setEditor(next);
    setFuture([]);
  }

  function undo() {
    setNotice("");
    setError("");
    const entry = past.at(-1);
    if (!entry) return;
    setPast(past.slice(0, -1));
    setFuture([{ state: editor, label: entry.label }, ...future]);
    setEditor(entry.state);
    setSelectedId(null);
  }

  function redo() {
    setNotice("");
    setError("");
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
      columns: operation.key === "sheets" ? [""] : undefined,
      values: operation.key === "calendar" ? { calendarId: "primary" } : {},
    };
    const next = [...steps];
    next.splice(insertIndex, 0, step);
    commit("Added " + operation.name, { ...editor, steps: next });
    setModalOpen(false);
    setSelectedId(step.id);
  }

  const dragStart = useRef<{
    x: number;
    y: number;
    scale: number;
    slots: { index: number; offset: number }[];
  } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<{
    index: number;
    offset: number;
    target: number;
  } | null>(null);

  function destinationAt(clientY: number) {
    const start = dragStart.current;
    if (!start) return null;
    const distance = clientY - start.y;
    return start.slots.reduce((closest, slot) =>
      Math.abs(slot.offset - distance) < Math.abs(closest.offset - distance)
        ? slot
        : closest,
    ).index;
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

  function updateColumns(columns: string[]) {
    commit("Edited spreadsheet columns", {
      ...editor,
      steps: steps.map((step) =>
        step.id === selectedId ? { ...step, columns } : step,
      ),
    });
  }

  function setField(key: string, value: string) {
    if (selectedStep?.columns && key.startsWith("column-")) {
      const columns = [...selectedStep.columns];
      columns[Number(key.slice(7))] = value;
      updateColumns(columns);
      return;
    }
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
    commit("Reset changes", saved);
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
    <main className="flex h-dvh flex-col overflow-hidden bg-[#fffdf9] text-[#211b22]">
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
              disabled={locked}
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
            {enabled
              ? "Published"
              : saved !== editor
                ? "Unsaved changes"
                : workflow
                  ? "Saved draft"
                  : "Draft"}
          </span>
          <button
            type="button"
            onClick={undo}
            disabled={locked || past.length === 0}
            title="Undo"
            aria-label="Undo"
            className={`flex size-9 items-center justify-center rounded-md border border-[#e8e2da] hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
          >
            <ArrowCounterClockwise size={18} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={locked || future.length === 0}
            title="Redo"
            aria-label="Redo"
            className={`flex size-9 items-center justify-center rounded-md border border-[#e8e2da] hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`}
          >
            <ArrowClockwise size={18} />
          </button>
          <span className="mx-1 hidden h-6 w-px bg-[#e8e2da] sm:block" />
          {workflow && !enabled && !workflow.hasRuns && (
            <button
              type="button"
              disabled={busy}
              onClick={deleteDraft}
              title="Delete draft"
              aria-label="Delete draft"
              className={`rounded-md p-2 text-[#9e481f] hover:bg-[#fbf3ed] ${focus}`}
            >
              <Trash size={18} />
            </button>
          )}
          {enabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={pause}
              className={`rounded-md border border-[#d9d2c8] px-4 py-2 text-sm ${focus}`}
            >
              Pause
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => save("draft")}
                className={`rounded-md border border-[#d9d2c8] px-3 py-2 text-sm hover:bg-[#f3f0ea] ${focus}`}
              >
                Save draft
              </button>
              <button
                type="button"
                disabled={busy || loading}
                onClick={() => {
                  if (checkInputs(true)) publishDialogRef.current?.showModal();
                }}
                className={`inline-flex items-center gap-2 rounded-md bg-[#626A2A] px-4 py-2 text-sm text-white hover:bg-[#4c5420] disabled:opacity-50 ${focus}`}
              >
                <UploadSimple size={16} />
                Publish
              </button>
            </>
          )}
        </div>
      </header>
      {error && (
        <p
          role="alert"
          className="bg-[#fbf3ed] px-5 py-2 text-sm text-[#79401f]"
        >
          {error}
        </p>
      )}
      {(busy || notice) && (
        <p
          role="status"
          className="bg-[#e9edda] px-5 py-2 text-sm text-[#4c5420]"
        >
          {busy ? "Saving…" : notice}
        </p>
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
                    Notes are temporary and clear when you leave this page.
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
                    Publishing checks your mappings against the latest Form
                    questions.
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
                    disabled={locked}
                    onClick={reset}
                    className={`mt-7 rounded-md border border-[#d9d2c8] px-3 py-2 text-sm font-medium hover:bg-[#f3f0ea] ${focus}`}
                  >
                    Reset changes
                  </button>
                  <p className="mt-3 text-xs leading-5 text-[#817781]">
                    {workflow?.hasRuns
                      ? "This workflow has run history and cannot be deleted."
                      : "Reset can be undone from the top bar."}
                  </p>
                </>
              )}
            </div>
          </aside>
        )}

        <CanvasViewport onDeselect={() => setSelectedId(null)}>
          <div className="mx-auto flex w-full max-w-[650px] flex-col items-center px-5 py-8 sm:px-8 sm:py-12">
            {steps.map((step, index) => {
              const operation = operationFor(step);
              const selected = selectedId === step.id;
              const ready = stepReady(step);
              return (
                <div key={step.id} className="w-full">
                  <button
                    type="button"
                    data-move-index={
                      index >= firstAction && !locked ? index : undefined
                    }
                    onPointerDown={(event) => {
                      if (!event.isPrimary || event.button !== 0) return;
                      dragged.current = false;
                      if (index < firstAction || locked) return;
                      const card = event.currentTarget;
                      const bounds = card.getBoundingClientRect();
                      // Measure the action slots before the card starts moving.
                      const slots = Array.from(
                        card
                          .closest("section")!
                          .querySelectorAll<HTMLElement>("[data-move-index]"),
                        (action) => ({
                          index: Number(action.dataset.moveIndex),
                          offset:
                            action.getBoundingClientRect().top - bounds.top,
                        }),
                      );
                      dragStart.current = {
                        slots,
                        scale: bounds.width / card.offsetWidth,
                        x: event.clientX,
                        y: event.clientY,
                      };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => {
                      const start = dragStart.current;
                      if (
                        !start ||
                        !event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        return;
                      if (
                        !dragged.current &&
                        Math.hypot(
                          event.clientX - start.x,
                          event.clientY - start.y,
                        ) < 5
                      )
                        return;
                      dragged.current = true;
                      setDrag({
                        index,
                        offset: (event.clientY - start.y) / start.scale,
                        target: destinationAt(event.clientY) ?? index,
                      });
                    }}
                    onPointerUp={(event) => {
                      if (!event.isPrimary || !dragStart.current) return;
                      const target = destinationAt(event.clientY);
                      dragStart.current = null;
                      setDrag(null);
                      if (dragged.current && target !== null && !locked)
                        moveStep(step.id, target);
                    }}
                    onLostPointerCapture={() => {
                      dragStart.current = null;
                      setDrag(null);
                    }}
                    onClick={(event) => {
                      if (event.detail > 0 && dragged.current) return;
                      setSelectedId(step.id);
                    }}
                    aria-pressed={selected}
                    style={
                      drag?.index === index
                        ? { translate: `0 ${drag.offset}px` }
                        : undefined
                    }
                    className={`${drag?.index === index ? "relative z-10 opacity-80 shadow-lg" : drag?.target === index ? "outline-2 outline-offset-4 outline-[#626A2A]" : ""} flex w-full items-center gap-4 rounded-lg border bg-[#fffdf9] p-4 text-left shadow-[0_2px_10px_rgb(33_27_34_/_5%)] sm:p-5 ${selected ? "border-[#626A2A] ring-2 ring-[#d8dfbd]" : "border-[#d9d2c8] hover:border-[#aeb985]"} ${focus}`}
                  >
                    <span className="text-[#a39a9b]">
                      {index >= firstAction && !locked ? (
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
                    {choices(index + 1).length > 0 && !locked && (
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
              {enabled
                ? "Pause to edit this workflow."
                : "Select a step to edit its settings."}
            </p>
          </div>
        </CanvasViewport>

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
                    disabled={loading || locked}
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
                      const value = fieldValue(selectedStep, key);
                      const columns = selectedStep.columns;
                      const columnIndex = Number(key.slice(7));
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
                        disabled: locked,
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
                          {error && (value || showErrors) && !loading && (
                            <p className="mt-1 text-xs text-[#9e481f]">
                              {error}
                            </p>
                          )}
                          {!select &&
                            key !== "spreadsheetId" &&
                            key !== "tab" &&
                            key !== "calendarId" &&
                            key !== "equals" &&
                            questions.length > 0 && (
                              <select
                                aria-label={"Insert data into " + label}
                                disabled={locked}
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
                          {columns &&
                            key.startsWith("column-") &&
                            !locked &&
                            columns.length > 1 && (
                              <div className="mt-2 flex gap-3 text-xs text-[#626A2A]">
                                {[-1, 1].map((direction) => {
                                  const target = columnIndex + direction;
                                  if (target < 0 || target >= columns.length)
                                    return null;
                                  return (
                                    <button
                                      key={direction}
                                      type="button"
                                      onClick={() => {
                                        const next = [...columns];
                                        [next[target], next[columnIndex]] = [
                                          next[columnIndex],
                                          next[target],
                                        ];
                                        updateColumns(next);
                                      }}
                                    >
                                      {direction < 0
                                        ? "Move left"
                                        : "Move right"}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  className="text-[#9e481f]"
                                  onClick={() =>
                                    updateColumns(
                                      columns.filter(
                                        (_, i) => i !== columnIndex,
                                      ),
                                    )
                                  }
                                >
                                  Remove column
                                </button>
                              </div>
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
                  {selectedStep.columns && !locked && (
                    <button
                      className="flex items-center gap-2 text-sm font-medium text-[#626A2A]"
                      type="button"
                      onClick={() =>
                        updateColumns([...(selectedStep.columns ?? []), ""])
                      }
                    >
                      <Plus size={16} />
                      Add column
                    </button>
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
              {selectedIndex > 0 && !locked && (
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
              {enabled
                ? "Pause to edit this workflow."
                : "Save a draft to keep your changes."}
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
        aria-labelledby="publish-heading"
        className="m-auto w-[min(460px,calc(100vw-24px))] rounded-xl border border-[#e8e2da] bg-[#fffdf9] p-6 text-[#211b22] shadow-xl backdrop:bg-[#211b22]/55"
      >
        <h2 id="publish-heading" className="text-xl font-medium">
          Publish workflow?
        </h2>
        <p className="mt-3 break-words text-sm">{name}</p>
        <p className="mt-2 text-sm text-[#625b65]">
          New Form responses will trigger this workflow while the worker is
          running. Any previously queued runs will resume with their original
          settings.
        </p>
        <div className="mt-6 flex justify-end gap-3 text-sm">
          <button
            type="button"
            className="px-3"
            onClick={() => publishDialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-md bg-[#626A2A] px-4 py-2 text-white"
            onClick={() => {
              publishDialogRef.current?.close();
              void save("publish");
            }}
          >
            Confirm publish
          </button>
        </div>
      </dialog>
    </main>
  );
}

function CanvasViewport({
  children,
  onDeselect,
}: {
  children: React.ReactNode;
  onDeselect: () => void;
}) {
  const [panWheel, setPanWheel] = useState(false);
  const view = useRef<ReactZoomPanPinchContentRef>(null);
  const controls = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(100);
  const button = `inline-flex h-8 items-center justify-center rounded-md px-2 text-sm font-medium hover:bg-[#f3f0ea] disabled:opacity-40 ${focus}`;
  function fit() {
    const api = view.current;
    const surface = api?.instance.wrapperComponent;
    const content = api?.instance.contentComponent;
    if (!api || !surface || !content || !controls.current) return;
    // Content fills the viewport width and includes padding around the steps.
    const width = surface.clientWidth;
    const height = surface.clientHeight - controls.current.offsetHeight - 24;
    const scale = Math.max(0.25, Math.min(1, height / content.offsetHeight));
    void api.setTransform(
      (width * (1 - scale)) / 2,
      (height - content.offsetHeight * scale) / 2,
      scale,
      180,
    );
  }

  return (
    <section
      aria-label="Workflow canvas"
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#f7f5f0]"
    >
      <TransformWrapper
        ref={view}
        limitToBounds={false}
        panning={{ excluded: ["button"], velocityDisabled: true }}
        minScale={0.25}
        maxScale={2}
        disablePadding
        smooth
        wheel={{ wheelDisabled: panWheel, step: 0.003 }}
        trackPadPanning={{ disabled: !panWheel, velocityDisabled: true }}
        onTransform={({ instance }, { positionX, positionY, scale }) => {
          setZoom(Math.round(scale * 100));
          const surface = instance.wrapperComponent;
          if (!surface) return;
          surface.style.backgroundPosition = `${positionX}px ${positionY}px`;
          surface.style.backgroundSize = `${24 * scale}px ${24 * scale}px`;
        }}
        doubleClick={{ disabled: true }}
      >
        <TransformComponent
          wrapperProps={{
            onClick: (event) => {
              if (
                event.target instanceof Element &&
                !event.target.closest("button")
              )
                onDeselect();
            },
          }}
          wrapperStyle={{
            width: "100%",
            height: "100%",
            backgroundImage: "radial-gradient(#d6d0c6 0.9px, transparent 1px)",
            backgroundSize: "24px 24px",
            overscrollBehavior: "contain",
          }}
          contentStyle={{ width: "100%" }}
          wrapperClass="cursor-grab active:cursor-grabbing select-none [&_button]:cursor-pointer [&_button[data-move-index]]:cursor-grab [&_button[data-move-index]]:touch-none [&_button[data-move-index]]:active:cursor-grabbing"
        >
          {children}
        </TransformComponent>
      </TransformWrapper>
      <div
        ref={controls}
        className="pointer-events-none absolute inset-x-3 bottom-4 flex flex-wrap items-center justify-between gap-2"
      >
        <div
          role="group"
          aria-label="Canvas view"
          className="pointer-events-auto flex items-center rounded-lg border border-[#e8e2da] bg-[#fffdf9] p-1 shadow-sm"
        >
          <button
            type="button"
            aria-label="Zoom out"
            className={button}
            disabled={zoom <= 25}
            onClick={() => view.current?.zoomOut(0.1, 140)}
          >
            <Minus size={16} />
          </button>
          <output
            aria-label="Canvas zoom"
            className="w-12 text-center text-sm tabular-nums"
          >
            {zoom}%
          </output>
          <button
            type="button"
            aria-label="Zoom in"
            className={button}
            disabled={zoom >= 200}
            onClick={() => view.current?.zoomIn(0.1, 140)}
          >
            <Plus size={16} />
          </button>
          <span className="mx-1 h-4 w-px bg-[#e8e2da]" />
          <button
            type="button"
            aria-label="Fit workflow"
            className={button}
            onClick={fit}
          >
            <CornersOut size={16} className="mr-1" />
            Fit
          </button>
          <button
            type="button"
            aria-label="Reset view"
            className={button}
            onClick={() => view.current?.resetTransform(180)}
          >
            Reset
          </button>
        </div>
        <label className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#e8e2da] bg-[#fffdf9] px-3 py-2 text-xs text-[#625b65] shadow-sm">
          Wheel
          <select
            aria-label="Wheel action"
            className={`rounded text-sm font-medium text-[#211b22] ${focus}`}
            value={panWheel ? "pan" : "zoom"}
            onChange={(event) => setPanWheel(event.target.value === "pan")}
          >
            <option value="zoom">Mouse</option>
            <option value="pan">Trackpad</option>
          </select>
        </label>
      </div>
    </section>
  );
}
