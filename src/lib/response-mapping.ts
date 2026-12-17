import { Temporal } from "@js-temporal/polyfill";
import type { CalendarEventInput, GmailMessageInput } from "./run-execution";
import {
  bareEmail,
  workflowSteps,
  type SavedConfig,
  type RunConfigSnapshot,
} from "./workflow-config";

const fields = [
  "name",
  "email",
  "requestType",
  "requestedDate",
  "requestedTime",
  "notes",
] as const;
const placeholders = new Set([
  "name",
  "requestType",
  "requestedDate",
  "requestedTime",
  "notes",
]);

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function validTemplate(value: string): boolean {
  const rest = value.replace(/{{([^{}]+)}}/g, (_match, key: string) =>
    placeholders.has(key) ? "" : "{{invalid}}",
  );
  return !rest.includes("{{") && !rest.includes("}}");
}

type Snapshot = RunConfigSnapshot<SavedConfig>;
function checkedSteps(snapshot: Snapshot) {
  if (!snapshot?.formId?.trim() || !snapshot.config)
    throw new Error("Saved run configuration is invalid");
  if (!("version" in snapshot.config)) checkLegacySnapshot(snapshot);
  return workflowSteps(snapshot.config);
}

function checkLegacySnapshot(value: unknown) {
  const root = record(value);
  const config = record(root.config);
  const questions = record(config.questions);
  const filter = record(config.filter);
  const gmail = record(config.gmail);
  const ids = fields.map((field) => questions[field]);
  if (
    typeof root.formId !== "string" ||
    !root.formId.trim() ||
    typeof config.calendarId !== "string" ||
    !config.calendarId.trim() ||
    config.timeZone !== "America/Los_Angeles" ||
    filter.equals !== "Consultation" ||
    ids.some((id) => typeof id !== "string" || !id.trim()) ||
    new Set(ids).size !== fields.length ||
    typeof gmail.subject !== "string" ||
    !gmail.subject.trim() ||
    typeof gmail.body !== "string" ||
    !gmail.body.trim() ||
    !validTemplate(gmail.subject) ||
    !validTemplate(gmail.body)
  ) {
    throw new Error("Saved run configuration is invalid");
  }
}

function answerText(
  answers: Record<string, unknown>,
  questionId: string,
  label: string,
  optional = false,
  trim = true,
): string {
  const raw = answers[questionId];
  if (raw === undefined && optional) return "";
  const values = record(record(raw).textAnswers).answers;
  if (
    !Array.isArray(values) ||
    values.length !== 1 ||
    typeof record(values[0]).value !== "string"
  ) {
    throw new Error(`${label} answer is invalid`);
  }
  const text = record(values[0]).value as string;
  if (!text.trim() && !optional) throw new Error(`${label} answer is invalid`);
  return trim ? text.trim() : text;
}

function eventTimes(requestedDate: string, requestedTime: string) {
  const timeZone = "America/Los_Angeles" as const;
  let start: Temporal.ZonedDateTime;
  let end: Temporal.ZonedDateTime;
  try {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ||
      !/^\d{2}:\d{2}$/.test(requestedTime)
    ) {
      throw new Error();
    }
    const plain = Temporal.PlainDateTime.from(
      `${requestedDate}T${requestedTime}:00`,
      { overflow: "reject" },
    );
    start = plain.toZonedDateTime(timeZone, {
      disambiguation: "reject",
    });
    end = start.add({ minutes: 60 });
    if (start.year < 1 || end.year > 9999) throw new Error();
  } catch {
    throw new Error("Requested date or time is invalid");
  }

  return {
    startDateTime: start.toString({ timeZoneName: "never" }),
    endDateTime: end.toString({ timeZoneName: "never" }),
    timeZone,
  };
}

export function evaluateFilter(
  answers: Record<string, unknown>,
  snapshot: Snapshot,
): "matched" | "filtered_out" {
  const first = checkedSteps(snapshot)[0];
  if (first.name !== "filter") return "matched";
  const value = answerText(
    record(answers),
    first.questionId,
    "Request type",
    false,
    false,
  );
  return value === first.equals ? "matched" : "filtered_out";
}

type Actions = {
  sheets: { spreadsheetId: string; tab: string; values: string[] };
  calendar: Omit<CalendarEventInput, "eventId">;
  gmail: GmailMessageInput;
};

export function prepareActions(
  answers: Record<string, unknown>,
  snapshot: RunConfigSnapshot,
  senderEmail: string,
): Omit<Actions, "sheets">;
export function prepareActions(
  answers: Record<string, unknown>,
  snapshot: Snapshot,
  senderEmail: string,
): Partial<Actions>;
export function prepareActions(
  answers: Record<string, unknown>,
  snapshot: Snapshot,
  senderEmail: string,
): Partial<Actions> {
  if (evaluateFilter(answers, snapshot) !== "matched")
    throw new Error("Response does not match Filter");
  const source = record(answers);
  const optionalNotes =
    "questions" in snapshot.config
      ? snapshot.config.questions.notes
      : undefined;
  const render = (template: string) =>
    template.replace(/{{([^{}]+)}}/g, (_, id: string) =>
      answerText(source, id, "Mapped", id === optionalNotes),
    );
  const actions: Partial<Actions> = {};
  for (const step of checkedSteps(snapshot)) {
    if (step.name === "sheets")
      actions.sheets = {
        spreadsheetId: step.spreadsheetId,
        tab: step.tab,
        values: step.values.map(render),
      };
    if (step.name === "gmail") {
      const to = render(step.to),
        subject = render(step.subject),
        body = render(step.body);
      if (!bareEmail(to)) throw new Error("Email answer is invalid");
      if (!bareEmail(senderEmail)) throw new Error("Sender address is invalid");
      if (!subject.trim() || /[\r\n]/.test(subject))
        throw new Error("Gmail subject is invalid");
      if (!body.trim()) throw new Error("Gmail body is invalid");
      actions.gmail = { from: senderEmail, to, subject, body };
    }
    if (step.name === "calendar") {
      const title = render(step.title);
      if (!title.trim() || /[\r\n]/.test(title))
        throw new Error("Event title is invalid");
      const date = answerText(
        source,
        step.dateQuestionId,
        "Requested date",
        false,
        false,
      );
      const time = answerText(
        source,
        step.timeQuestionId,
        "Requested time",
        false,
        false,
      );
      actions.calendar = {
        calendarId: step.calendarId,
        title,
        description: render(step.description),
        ...eventTimes(date, time),
      };
    }
  }
  return actions;
}
