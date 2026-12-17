export type FormQuestion = {
  id: string;
  title: string;
  type:
    | "shortText"
    | "paragraph"
    | "multipleChoice"
    | "date"
    | "time"
    | "unsupported";
  required: boolean;
  options?: string[];
  hasYear?: boolean;
  includeTime?: boolean;
  duration?: boolean;
};

export type FormMetadata = {
  formId: string;
  questions: FormQuestion[];
};

export type WorkflowConfig = {
  calendarId: string;
  timeZone: "America/Los_Angeles";
  questions: {
    name: string;
    email: string;
    requestType: string;
    requestedDate: string;
    requestedTime: string;
    notes: string;
  };
  filter: { equals: "Consultation" };
  gmail: { subject: string; body: string };
};

export type SavedConfig = WorkflowConfig | OrderedWorkflowConfig;
export type RunConfigSnapshot<T extends SavedConfig = WorkflowConfig> = {
  formId: string;
  config: T;
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function requiredString(value: unknown, label: string): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new Error(`${label} is required`);
  return text;
}

export function hasCompleteWorkflowFields(value: unknown): boolean {
  const input = record(value);
  if ("version" in input || "steps" in input) {
    try {
      readOrderedConfig(input);
      return true;
    } catch {
      return false;
    }
  }
  const selected = record(input.questions);
  const filter = record(input.filter);
  const gmail = record(input.gmail);
  return [
    input.calendarId,
    input.timeZone,
    selected.name,
    selected.email,
    selected.requestType,
    selected.requestedDate,
    selected.requestedTime,
    selected.notes,
    filter.equals,
    gmail.subject,
    gmail.body,
  ].every((part) => typeof part === "string" && part.trim().length > 0);
}

function checkPlaceholders(value: string): void {
  const allowed = new Set([
    "name",
    "requestType",
    "requestedDate",
    "requestedTime",
    "notes",
  ]);
  const withoutKnown = value.replace(/{{([^{}]+)}}/g, (_match, key: string) => {
    if (!allowed.has(key)) throw new Error("Unknown message placeholder");
    return "";
  });
  if (withoutKnown.includes("{{") || withoutKnown.includes("}}")) {
    throw new Error("Invalid message placeholder");
  }
}

export function validateWorkflowConfig(
  value: unknown,
  form: FormMetadata,
): WorkflowConfig | OrderedWorkflowConfig {
  const input = record(value);
  if ("version" in input || "steps" in input)
    return readOrderedConfig(input, form);
  const selected = record(input.questions);
  const filter = record(input.filter);
  const gmail = record(input.gmail);
  const questions = {
    name: requiredString(selected.name, "Name question"),
    email: requiredString(selected.email, "Email question"),
    requestType: requiredString(selected.requestType, "Request type question"),
    requestedDate: requiredString(selected.requestedDate, "Date question"),
    requestedTime: requiredString(selected.requestedTime, "Time question"),
    notes: requiredString(selected.notes, "Notes question"),
  };
  if (new Set(Object.values(questions)).size !== 6) {
    throw new Error("Select a different question for each field");
  }

  const expected: Array<{
    key: keyof typeof questions;
    type: FormQuestion["type"];
    required: boolean;
  }> = [
    { key: "name", type: "shortText", required: true },
    { key: "email", type: "shortText", required: true },
    { key: "requestType", type: "multipleChoice", required: true },
    { key: "requestedDate", type: "date", required: true },
    { key: "requestedTime", type: "time", required: true },
    { key: "notes", type: "paragraph", required: false },
  ];
  for (const field of expected) {
    const question = form.questions.find(
      (item) => item.id === questions[field.key],
    );
    if (
      !question ||
      question.type !== field.type ||
      (field.required && !question.required) ||
      (field.key === "requestedDate" &&
        (!question.hasYear || question.includeTime)) ||
      (field.key === "requestedTime" && question.duration)
    ) {
      throw new Error(
        `${field.key} question does not match the reference Form`,
      );
    }
    if (
      field.key === "requestType" &&
      !question.options?.includes("Consultation")
    ) {
      throw new Error("Request type question needs a Consultation choice");
    }
  }

  const calendarId = requiredString(input.calendarId, "Calendar ID");
  if (input.timeZone !== "America/Los_Angeles") {
    throw new Error("Provider time zone must be America/Los_Angeles");
  }
  if (filter.equals !== "Consultation") {
    throw new Error("Filter must equal Consultation");
  }
  const subject = requiredString(gmail.subject, "Gmail subject");
  const body = requiredString(gmail.body, "Gmail body");
  if (/[\r\n]/.test(subject)) throw new Error("Gmail subject must be one line");
  checkPlaceholders(subject);
  checkPlaceholders(body);
  return {
    calendarId,
    timeZone: "America/Los_Angeles",
    questions,
    filter: { equals: "Consultation" },
    gmail: { subject, body },
  };
}

export type WorkflowStep =
  | { name: "filter"; questionId: string; equals: string }
  | { name: "sheets"; spreadsheetId: string; tab: string; values: string[] }
  | { name: "gmail"; to: string; subject: string; body: string }
  | {
      name: "calendar";
      calendarId: string;
      title: string;
      dateQuestionId: string;
      timeQuestionId: string;
      description: string;
    };

export type OrderedWorkflowConfig = { version: 2; steps: WorkflowStep[] };

export function compatibleQuestion(q: FormQuestion, type?: "date" | "time") {
  if (type === "date")
    return q.type === "date" && !!q.hasYear && !q.includeTime;
  if (type === "time") return q.type === "time" && !q.duration;
  return q.type !== "unsupported";
}

// Stored snapshots use the same checks without fetching current Form metadata.
export function readOrderedConfig(
  value: unknown,
  form?: FormMetadata,
  draft = false,
): OrderedWorkflowConfig {
  const input = record(value);
  if (
    input.version !== 2 ||
    !Array.isArray(input.steps) ||
    (!draft && !input.steps.length) ||
    Object.keys(input).some((k) => k !== "version" && k !== "steps")
  )
    throw new Error("Expected an ordered workflow with actions");
  function question(id: string, type?: "date" | "time") {
    if (!form) return;
    const q = form.questions.find((item) => item.id === id);
    if (!q || !compatibleQuestion(q, type))
      throw new Error("Missing or incompatible Form question");
  }
  function template(text: string) {
    if (draft) return text;
    const rest = text.replace(/\{\{([^{}]+)\}\}/g, (_, id: string) => {
      question(id);
      return "";
    });
    if (rest.includes("{{") || rest.includes("}}"))
      throw new Error("Invalid placeholder");
    return text;
  }
  const steps: WorkflowStep[] = [];
  for (const item of input.steps) {
    const step = record(item);
    if (steps.some((s) => s.name === step.name))
      throw new Error("Each step can be used once");
    const field = (key: string) => {
      if (!draft) return requiredString(step[key], key);
      const value = step[key] ?? "";
      if (typeof value !== "string") throw new Error("Invalid draft field");
      return value;
    };
    let parsed: WorkflowStep;
    switch (step.name) {
      case "filter": {
        if (steps.length) throw new Error("Filter must precede actions");
        const questionId = field("questionId");
        question(questionId);
        parsed = { name: "filter", questionId, equals: field("equals") };
        break;
      }
      case "sheets": {
        const spreadsheetId = field("spreadsheetId");
        if (!draft && !/^[a-zA-Z0-9_-]+$/.test(spreadsheetId))
          throw new Error("Sheets requires a spreadsheet ID");
        if (!Array.isArray(step.values) || (!draft && !step.values.length))
          throw new Error("Sheets requires column values");
        const values = step.values.map((value) => {
          if (typeof value !== "string" || (!draft && !value.trim()))
            throw new Error("Sheets requires a value for each column");
          return template(value);
        });
        parsed = { name: "sheets", spreadsheetId, tab: field("tab"), values };
        break;
      }
      case "gmail": {
        const to = template(field("to"));
        const subject = template(field("subject"));
        if (!draft && !/^\{\{[^{}]+\}\}$/.test(to) && !bareEmail(to))
          throw new Error("Gmail recipient must be one address or question");
        if (!draft && /[\r\n]/.test(subject))
          throw new Error("Gmail subject must be one line");
        parsed = { name: "gmail", to, subject, body: template(field("body")) };
        break;
      }
      case "calendar": {
        const dateQuestionId = field("dateQuestionId"),
          timeQuestionId = field("timeQuestionId");
        question(dateQuestionId, "date");
        question(timeQuestionId, "time");
        if (
          step.description !== undefined &&
          typeof step.description !== "string"
        )
          throw new Error("Invalid event description");
        parsed = {
          name: "calendar",
          calendarId: field("calendarId"),
          title: template(field("title")),
          dateQuestionId,
          timeQuestionId,
          description: template(step.description ?? ""),
        };
        break;
      }
      default:
        throw new Error("Unsupported workflow step");
    }
    if (Object.keys(step).some((key) => !Object.hasOwn(parsed, key)))
      throw new Error("Unsupported step field");
    steps.push(parsed);
  }
  if (!draft && !steps.some((s) => s.name !== "filter"))
    throw new Error("An action is required");
  return { version: 2, steps };
}
export function bareEmail(value: string): boolean {
  if (value.length > 254 || /[\r\n\s,;<>():\u0000-\u001f]/.test(value))
    return false;
  const pieces = value.split("@");
  if (pieces.length !== 2) return false;
  const [local, domain] = pieces;
  if (
    !local ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..")
  )
    return false;
  if (!/^[A-Za-z0-9._%+-]+$/.test(local)) return false;
  const labels = domain.split(".");
  return (
    labels.length >= 2 &&
    labels.every(
      (label) =>
        label.length <= 63 &&
        /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label),
    ) &&
    /^[A-Za-z]{2,}$/.test(labels.at(-1)!)
  );
}

// Translate at read time so a legacy draft or run is never rewritten.
export function workflowSteps(config: SavedConfig): WorkflowStep[] {
  if ("version" in config) return readOrderedConfig(config).steps;
  const q = config.questions;
  const token = (id: string) => "{{" + id + "}}";
  const translate = (text: string) =>
    text.replace(/{{([^{}]+)}}/g, (_, key: keyof typeof q) => token(q[key]));
  return [
    { name: "filter", questionId: q.requestType, equals: config.filter.equals },
    {
      name: "calendar",
      calendarId: config.calendarId,
      title: "Consultation request — " + token(q.name),
      dateQuestionId: q.requestedDate,
      timeQuestionId: q.requestedTime,
      description: token(q.notes),
    },
    {
      name: "gmail",
      to: token(q.email),
      subject: translate(config.gmail.subject),
      body: translate(config.gmail.body),
    },
  ];
}
