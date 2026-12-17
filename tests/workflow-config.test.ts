import assert from "node:assert/strict";
import { test } from "node:test";
import { validateWorkflowConfig } from "../src/lib/workflow-config";
import {
  config,
  metadata,
  questions,
  gmailStep,
  calendarStep,
  filterStep,
} from "./workflow-fixtures";

test("validates the fixed reference mapping and trims the Calendar ID", () => {
  const actual = validateWorkflowConfig(config, metadata);
  assert.ok("calendarId" in actual);
  assert.equal(actual.calendarId, "primary");
  assert.equal(actual.questions.requestedDate, "date");
  assert.equal(actual.gmail.subject, "Request from {{name}}");
});

test("rejects an incomplete mapping and duplicate question IDs", () => {
  assert.throws(
    () =>
      validateWorkflowConfig(
        { ...config, questions: { ...config.questions, email: "" } },
        metadata,
      ),
    /email question/i,
  );
  assert.throws(
    () =>
      validateWorkflowConfig(
        { ...config, questions: { ...config.questions, email: "name" } },
        metadata,
      ),
    /different question/i,
  );
});

test("rejects a wrong question type, optional required field, or missing Consultation choice", () => {
  assert.throws(
    () =>
      validateWorkflowConfig(config, {
        ...metadata,
        questions: questions.map((question) =>
          question.id === "date" ? { ...question, hasYear: false } : question,
        ),
      }),
    /date question/i,
  );
  assert.throws(
    () =>
      validateWorkflowConfig(config, {
        ...metadata,
        questions: questions.map((question) =>
          question.id === "email" ? { ...question, required: false } : question,
        ),
      }),
    /email question/i,
  );
  assert.throws(
    () =>
      validateWorkflowConfig(config, {
        ...metadata,
        questions: questions.map((question) =>
          question.id === "request"
            ? { ...question, options: ["Other"] }
            : question,
        ),
      }),
    /Consultation choice/i,
  );
});

test("rejects unknown placeholders and unsafe subject headers", () => {
  assert.throws(
    () =>
      validateWorkflowConfig(
        { ...config, gmail: { ...config.gmail, body: "Hi {{unknown}}" } },
        metadata,
      ),
    /placeholder/i,
  );
  assert.throws(
    () =>
      validateWorkflowConfig(
        { ...config, gmail: { ...config.gmail, subject: "Hi\nBcc: a@b" } },
        metadata,
      ),
    /subject/i,
  );
});

test("rejects combined date-time and elapsed-duration questions", () => {
  assert.throws(
    () =>
      validateWorkflowConfig(config, {
        ...metadata,
        questions: questions.map((question) =>
          question.id === "date"
            ? { ...question, includeTime: true }
            : question,
        ),
      }),
    /date question/i,
  );
  assert.throws(
    () =>
      validateWorkflowConfig(config, {
        ...metadata,
        questions: questions.map((question) =>
          question.id === "time" ? { ...question, duration: true } : question,
        ),
      }),
    /time question/i,
  );
});

test("validates only selected actions and keeps their order and question IDs", () => {
  const small = {
    ...metadata,
    questions: questions.slice(0, 2).map((q) => ({ ...q, title: "Renamed" })),
  };
  const saved = { version: 2, steps: [gmailStep] };
  assert.deepEqual(validateWorkflowConfig(saved, small), saved);
  assert.throws(
    () =>
      validateWorkflowConfig(saved, {
        ...small,
        questions: small.questions.slice(1),
      }),
    /question/i,
  );
  const both = { version: 2, steps: [filterStep, gmailStep, calendarStep] };
  assert.deepEqual(validateWorkflowConfig(both, metadata), both);
  assert.deepEqual(
    validateWorkflowConfig({ version: 2, steps: [calendarStep] }, metadata),
    { version: 2, steps: [calendarStep] },
  );
});

test("rejects invalid step order, references, fields and unsupported operations", () => {
  for (const steps of [
    [],
    [filterStep],
    [gmailStep, gmailStep],
    [gmailStep, filterStep],
    [{ name: "sheets" }],
    [{ ...gmailStep, body: "" }],
    [{ ...gmailStep, to: "bad" }],
    [{ ...gmailStep, subject: "bad\nheader" }],
    [{ ...gmailStep, body: "{{oops" }],
    [{ ...gmailStep, unexpected: true }],
    [{ ...calendarStep, timeQuestionId: "date" }],
    [{ ...filterStep, questionId: "bad" }, gmailStep],
  ]) {
    assert.throws(() =>
      validateWorkflowConfig({ version: 2, steps }, metadata),
    );
  }
});

test("Sheets requires a destination and valid column mappings at publish", () => {
  const row = {
    name: "sheets",
    spreadsheetId: "abc",
    tab: "New leads",
    values: ["{{name}}", "lead"],
  };
  const saved = {
    version: 2,
    steps: [filterStep, row, gmailStep, calendarStep],
  };
  assert.deepEqual(validateWorkflowConfig(saved, metadata), saved);
  for (const changes of [
    { spreadsheetId: "" },
    { tab: " " },
    { values: [] },
    { values: [123] },
    { values: ["{{gone}}"] },
    { values: ["{{invalid"] },
  ])
    assert.throws(() =>
      validateWorkflowConfig(
        { version: 2, steps: [{ ...row, ...changes }] },
        metadata,
      ),
    );
  assert.throws(() =>
    validateWorkflowConfig({ version: 2, steps: [row, row] }, metadata),
  );
});
