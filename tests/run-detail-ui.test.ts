import { setSession } from "./owner-session";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Pool } from "pg";
import RunList from "../src/app/runs/run-list";
import type { Run } from "../src/lib/runs";

test("an empty run list explains that no responses were detected", () => {
  const html = renderToStaticMarkup(RunList({ runs: [] }));
  assert.match(html, /No responses detected yet/);
});

test("each listed run links to its detail without showing answers", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const run: Run = {
    id,
    workflowId: "22222222-2222-4222-8222-222222222222",
    responseId: "response-1",
    createTime: new Date("2026-10-10T12:00:00.000Z"),
    lastSubmittedTime: new Date("2026-10-10T12:01:00.000Z"),
    answers: { text: "PRIVATE_ANSWER_SENTINEL" },
    configSnapshot: null,
    state: "queued",
    createdAt: new Date("2026-10-10T12:02:00.000Z"),
  };
  const html = renderToStaticMarkup(RunList({ runs: [run] }));
  assert.match(html, /href="\/runs\/11111111-1111-4111-8111-111111111111"/);
  assert.doesNotMatch(html, /PRIVATE_ANSWER_SENTINEL/);
});

test("run list shows readable terminal states", () => {
  const run: Run = {
    id: "11111111-1111-4111-8111-111111111111",
    workflowId: "22222222-2222-4222-8222-222222222222",
    responseId: "response-1",
    createTime: new Date("2026-10-10T12:00:00.000Z"),
    lastSubmittedTime: new Date("2026-10-10T12:01:00.000Z"),
    answers: {},
    configSnapshot: null,
    state: "partially_failed",
    createdAt: new Date("2026-10-10T12:02:00.000Z"),
  };
  assert.match(
    renderToStaticMarkup(RunList({ runs: [run] })),
    /State: .*Partially failed/,
  );
});

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error("Missing TEST_DATABASE_URL");
const admin = new Pool({ connectionString });
const schema = `m03_ui_${randomUUID().replaceAll("-", "")}`;
let db: Pool;

before(async () => {
  await setSession();
  await admin.query(`CREATE SCHEMA ${schema}`);
  const url = new URL(connectionString);
  url.searchParams.set("options", `-csearch_path=${schema}`);
  process.env.DATABASE_URL = url.toString();
  const { getDb } = await import("../src/lib/db");
  db = getDb();
  for (const migration of [
    "001_init",
    "002_workflow_config",
    "003_run_execution",
    "004_recovery",
    "005_gmail_uncertainty",
    "006_ordered_steps",
  ]) {
    await db.query(await readFile(`db/${migration}.sql`, "utf8"));
  }
});

after(async () => {
  if (db) await db.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
});

test("disconnect requires a pause, prevents publishing and blocks only the chosen Google app", async () => {
  const { mkdtemp, rm, readFile, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { setConnection, isDisconnected } =
    await import("../src/lib/google/connections");
  const { getGoogleAuth } = await import("../src/lib/google/auth");
  const { saveWorkflow, setWorkflowEnabled } =
    await import("../src/lib/workflows");
  const { metadata, config } = await import("./workflow-fixtures");
  const folder = await mkdtemp(join(tmpdir(), "calira-app-"));
  const token = join(folder, "token");
  const previous = process.env.GOOGLE_TOKEN_FILE;
  process.env.GOOGLE_TOKEN_FILE = token;
  try {
    await writeFile(token, "untouched");

    const saved = await saveWorkflow(
      { name: "Booking", formId: metadata.formId, config, publish: true },
      db,
      metadata,
    );
    assert.equal(await setConnection(db, "Gmail", false), false);
    assert.equal(await isDisconnected("Gmail"), false);
    await setWorkflowEnabled(saved.id, false, new Date(), db);
    // A paused workflow can still have a run using an earlier set of steps.
    const snapshot = {
      formId: metadata.formId,
      config: {
        version: 2,
        steps: [
          {
            name: "sheets",
            spreadsheetId: "example",
            tab: "Leads",
            values: ["{{name}}"],
          },
        ],
      },
    };
    await db.query(
      `INSERT INTO run (workflow_id, response_id, create_time, last_submitted_time,
        answers_json, config_snapshot, state)
       VALUES ($1, 'running-sheets', now(), now(), '{}', $2, 'running')`,
      [saved.id, snapshot],
    );
    assert.equal(await setConnection(db, "Google Sheets", false), false);
    assert.equal(await setConnection(db, "Gmail", false), true);
    assert.equal(await isDisconnected("Google Calendar"), false);
    await assert.rejects(getGoogleAuth("Gmail"), /Reconnect Gmail/);
    await assert.rejects(
      setWorkflowEnabled(saved.id, true, new Date(), db, metadata),
      /Reconnect Gmail/,
    );
    await assert.rejects(
      saveWorkflow(
        { name: "Blocked", formId: metadata.formId, config, publish: true },
        db,
        metadata,
      ),
      /Reconnect Gmail/,
    );
    assert.equal(await setConnection(db, "Gmail", true), true);
    await setWorkflowEnabled(saved.id, true, new Date(), db, metadata);
    await db.query("DELETE FROM workflow WHERE id=$1", [saved.id]);
    assert.equal(await readFile(token, "utf8"), "untouched");
    await assert.rejects(
      setConnection(db, "../other", true),
      /Invalid connection/,
    );
  } finally {
    if (previous === undefined) delete process.env.GOOGLE_TOKEN_FILE;
    else process.env.GOOGLE_TOKEN_FILE = previous;
    await rm(folder, { recursive: true, force: true });
  }
});

async function fixtureRun(state = "queued", detectionOnly = false) {
  const workflow = await db.query<{ id: string }>(
    "INSERT INTO workflow (name, form_id) VALUES ('Run UI', $1) RETURNING id",
    [`form-${randomUUID()}`],
  );
  const run = await db.query<{ id: string }>(
    `INSERT INTO run (workflow_id, response_id, create_time, last_submitted_time,
                      answers_json, config_snapshot, state)
     VALUES ($1, $2, $3, $3, $4::jsonb, $5::jsonb, $6) RETURNING id`,
    [
      workflow.rows[0].id,
      `response-${randomUUID()}`,
      "2026-10-10T12:01:00.000Z",
      JSON.stringify({ answer: "PRIVATE_ANSWER_SENTINEL" }),
      detectionOnly
        ? null
        : JSON.stringify({ emailBody: "PRIVATE_EMAIL_BODY_SENTINEL" }),
      state,
    ],
  );
  return run.rows[0].id;
}

async function step(
  runId: string,
  name: "filter" | "calendar" | "gmail" | "sheets",
  state: string,
  fields: {
    summary?: string;
    externalId?: string;
    errorCode?: string;
    errorMessage?: string;
    attemptCount?: number;
    nextAttemptAt?: string;
    uncertainSendSeen?: boolean;
  } = {},
) {
  await db.query(
    `INSERT INTO step_run (run_id, step_name, state, attempt_count, started_at,
                           finished_at, result_summary, external_id, error_code, error_message,
                           next_attempt_at, uncertain_send_seen, position)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      runId,
      name,
      state,
      fields.attemptCount ?? 0,
      state === "pending" || state === "skipped"
        ? null
        : "2026-10-10T12:02:00.000Z",
      ["pending", "running"].includes(state)
        ? null
        : "2026-10-10T12:03:00.000Z",
      fields.summary ?? null,
      fields.externalId ?? null,
      fields.errorCode ?? null,
      fields.errorMessage ?? null,
      fields.nextAttemptAt ?? null,
      fields.uncertainSendSeen ?? false,
      { filter: 1, calendar: 2, gmail: 3, sheets: 4 }[name],
    ],
  );
}

async function detailHtml(id: string, retry?: string) {
  const { default: RunDetailPage } = await import("../src/app/runs/[id]/page");
  return renderToStaticMarkup(
    await RunDetailPage({
      params: Promise.resolve({ id }),
      searchParams: retry ? Promise.resolve({ retry }) : undefined,
    }),
  );
}

test("workspace distinguishes empty data from a database outage", async () => {
  const { default: Home } = await import("../src/app/home/page");
  const { default: Runs } = await import("../src/app/runs/page");
  const render = async () =>
    renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));
  const empty = await render();
  assert.match(empty, /Demo Owner/);
  assert.match(empty, /owner@example.com/);
  assert.match(empty, /Profile menu/);
  assert.match(empty, /Log out/);
  assert.match(empty, /role="tab"[^>]*>.*Profile/);
  assert.match(empty, /Confirmation duration|Manage Google profile/);
  assert.doesNotMatch(empty, />General<|>Sign out</);
  assert.match(empty, /No workflows saved yet/);
  const legacy = renderToStaticMarkup(
    await Home({ searchParams: Promise.resolve({ view: "templates" }) }),
  );
  assert.match(legacy, /Save as template/);
  assert.doesNotMatch(
    legacy,
    /Lead capture|template=appointments|template=priority/,
  );
  for (const route of ["favorites", "templates", "connections", "runs"])
    assert.ok(empty.includes('href="/' + route + '"'));
  assert.doesNotMatch(legacy, /Stripe|Notion|Slack|No app connections yet/);
  assert.match(empty, /Search workflows/);
  assert.equal(empty.match(/Show tip /g)?.length, 5);
  assert.match(empty, /href="\/workflows\/new"/);
  await db.query("ALTER TABLE run RENAME TO offline_run");
  try {
    const unavailable = await render();
    assert.match(unavailable, /workspace is unavailable/);
    assert.doesNotMatch(
      unavailable,
      /No workflows saved yet|offline_run|SELECT/,
    );
    assert.match(renderToStaticMarkup(await Runs()), /history is unavailable/);
    assert.match(await detailHtml(randomUUID()), /details are unavailable/);
  } finally {
    await db.query("ALTER TABLE offline_run RENAME TO run");
  }
});

test("a missing run opens the 404 page", async () => {
  const { default: RunDetailPage } = await import("../src/app/runs/[id]/page");
  await assert.rejects(
    RunDetailPage({ params: Promise.resolve({ id: randomUUID() }) }),
    /NEXT_HTTP_ERROR_FALLBACK;404/,
  );
});

test("a malformed run ID opens the 404 page", async () => {
  const { default: RunDetailPage } = await import("../src/app/runs/[id]/page");
  await assert.rejects(
    RunDetailPage({ params: Promise.resolve({ id: "not-a-uuid" }) }),
    /NEXT_HTTP_ERROR_FALLBACK;404/,
  );
});

test("a queued snapshot run shows three ordered pending steps without private inputs", async () => {
  const id = await fixtureRun();
  const html = await detailHtml(id);
  assert.match(html, /Queued/);
  assert.match(html, /2026-10-10T12:01:00.000Z/);
  assert.match(html, /Filter[\s\S]*Calendar[\s\S]*Gmail/);
  assert.equal((html.match(/Pending/g) ?? []).length, 3);
  assert.doesNotMatch(
    html,
    /PRIVATE_ANSWER_SENTINEL|PRIVATE_EMAIL_BODY_SENTINEL/,
  );
});

test("a legacy run shows detection history even if step rows exist", async () => {
  const id = await fixtureRun("queued", true);
  await step(id, "calendar", "succeeded", { externalId: "should-be-hidden" });
  const html = await detailHtml(id);
  assert.match(html, /Detection history/);
  assert.doesNotMatch(html, /Filter|Calendar|Gmail|should-be-hidden/);
});

test("a filtered run shows skipped actions and no result IDs", async () => {
  const id = await fixtureRun("filtered_out");
  await step(id, "filter", "succeeded", {
    summary: "Filter did not match",
    attemptCount: 1,
  });
  await step(id, "calendar", "skipped");
  await step(id, "gmail", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /Filtered out/);
  assert.match(html, /Filter did not match/);
  assert.equal((html.match(/Skipped/g) ?? []).length, 2);
  assert.doesNotMatch(html, /Event ID|Message ID|Planned ID/);
});

test("a successful run shows confirmed action IDs and qualified Gmail wording", async () => {
  const id = await fixtureRun("succeeded");
  await step(id, "filter", "succeeded", {
    summary: "Filter matched",
    attemptCount: 1,
  });
  await step(id, "calendar", "succeeded", {
    summary: "Calendar event created",
    externalId: "event-confirmed",
    attemptCount: 1,
  });
  await step(id, "gmail", "succeeded", {
    summary: "Gmail accepted message",
    externalId: "message-confirmed",
    attemptCount: 1,
  });
  const html = await detailHtml(id);
  assert.match(html, /Event ID:[\s\S]*event-confirmed/);
  assert.match(html, /Message ID:[\s\S]*message-confirmed/);
  assert.match(html, /Accepted for sending. Delivery is unconfirmed/);
  assert.match(html, /2026-10-10T12:02:00.000Z/);
  assert.match(html, /2026-10-10T12:03:00.000Z/);
  assert.doesNotMatch(
    html,
    /PRIVATE_ANSWER_SENTINEL|PRIVATE_EMAIL_BODY_SENTINEL/,
  );
});

test("a pre-action failure shows its run error and skipped actions", async () => {
  const id = await fixtureRun("failed");
  await db.query(
    "UPDATE run SET error_code = $2, error_message = $3 WHERE id = $1",
    [id, "invalid_response", "Required response is invalid"],
  );
  await step(id, "filter", "succeeded", {
    summary: "Filter matched",
    attemptCount: 1,
  });
  await step(id, "calendar", "skipped");
  await step(id, "gmail", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /invalid_response/);
  assert.match(html, /Required response is invalid/);
  assert.equal((html.match(/Skipped/g) ?? []).length, 2);
});

test("a Calendar failure shows its safe step error and skipped Gmail", async () => {
  const id = await fixtureRun("failed");
  await step(id, "filter", "succeeded", {
    summary: "Filter matched",
    attemptCount: 1,
  });
  await step(id, "calendar", "failed", {
    errorCode: "calendar_rejected",
    errorMessage: "Calendar rejected event",
    attemptCount: 1,
  });
  await step(id, "gmail", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /calendar_rejected/);
  assert.match(html, /Calendar rejected event/);
  assert.match(html, /Gmail[\s\S]*Skipped/);
});

test("a definite Gmail failure retains the event and offers Gmail-only retry", async () => {
  const id = await fixtureRun("partially_failed");
  await step(id, "filter", "succeeded", {
    summary: "Filter matched",
    attemptCount: 1,
  });
  await step(id, "calendar", "succeeded", {
    externalId: "retained-event",
    attemptCount: 1,
  });
  await step(id, "gmail", "failed", {
    errorCode: "gmail_rejected",
    errorMessage: "Gmail rejected message",
    attemptCount: 1,
  });
  const html = await detailHtml(id);
  assert.match(html, /Partially failed/);
  assert.match(html, /Event ID:[\s\S]*retained-event/);
  assert.match(html, /gmail_rejected/);
  assert.match(html, /Calendar event retained/);
  assert.match(html, /Gmail step failed/);
  assert.match(html, /Retry Gmail only/);
  assert.doesNotMatch(html, /duplicate email|type="checkbox"/i);
});

test("an uncertain Gmail send requires an unchecked duplicate-risk acknowledgment", async () => {
  const id = await fixtureRun("partially_failed");
  await step(id, "filter", "succeeded");
  await step(id, "calendar", "succeeded", { externalId: "retained-event" });
  await step(id, "gmail", "uncertain", {
    errorCode: "gmail_outcome_unknown",
    errorMessage: "Message may have been sent",
    uncertainSendSeen: true,
  });
  const html = await detailHtml(id);
  assert.match(html, /Send outcome uncertain/);
  assert.match(html, /duplicate email/);
  assert.match(html, /type="checkbox"/);
  assert.doesNotMatch(html, /type="checkbox"[^>]*checked/);
  assert.match(html, /Retry Gmail, possibly sending a duplicate/);
  assert.match(html, /Calendar event retained/);
});

test("earlier uncertainty still requires warning after a later definite failure", async () => {
  const id = await fixtureRun("partially_failed");
  await step(id, "filter", "succeeded");
  await step(id, "calendar", "succeeded", { externalId: "retained-event" });
  await step(id, "gmail", "failed", { uncertainSendSeen: true });
  assert.match(await detailHtml(id), /duplicate email/);
});

test("a scheduled retry shows its due time", async () => {
  const id = await fixtureRun();
  await step(id, "filter", "succeeded");
  await step(id, "calendar", "pending", {
    nextAttemptAt: "2026-10-10T12:10:00.000Z",
    attemptCount: 1,
  });
  await step(id, "gmail", "pending");
  const html = await detailHtml(id);
  assert.match(html, /Retry scheduled/);
  assert.match(html, /2026-10-10T12:10:00.000Z/);
});

test("a disabled workflow shows queued Gmail retry as paused", async () => {
  const id = await fixtureRun();
  await db.query(
    "UPDATE workflow SET enabled = false WHERE id = (SELECT workflow_id FROM run WHERE id = $1)",
    [id],
  );
  await step(id, "calendar", "succeeded", { externalId: "retained-event" });
  await step(id, "gmail", "pending");
  const html = await detailHtml(id);
  assert.match(html, /Paused while workflow is disabled/);
  assert.doesNotMatch(html, /Retry Gmail only|duplicate email/);
});

test("an unresolved Calendar outcome has no action form", async () => {
  const id = await fixtureRun("failed");
  await step(id, "calendar", "uncertain", { externalId: "reserved-event" });
  await step(id, "gmail", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /Calendar outcome unresolved/);
  assert.doesNotMatch(html, /<form|Retry Gmail/);
});

test("retry result shows queued and running states and safe rejection", async () => {
  const queuedId = await fixtureRun();
  const forged = await detailHtml(queuedId, "queued");
  assert.doesNotMatch(
    forged,
    /Gmail-only retry queued|Gmail step queued|Gmail step running/,
  );

  const retryId = await fixtureRun();
  await step(retryId, "calendar", "succeeded", {
    externalId: "retained-event",
  });
  await step(retryId, "gmail", "pending");
  await db.query(
    "UPDATE step_run SET retry_mode='manual' WHERE run_id=$1 AND step_name='gmail'",
    [retryId],
  );
  const queued = await detailHtml(retryId, "queued");
  assert.match(queued, /Gmail step queued/);

  const runningId = await fixtureRun("running");
  await step(runningId, "calendar", "succeeded", {
    externalId: "retained-event",
  });
  await step(runningId, "gmail", "running", { attemptCount: 2 });
  await db.query(
    "UPDATE step_run SET retry_mode='manual' WHERE run_id=$1 AND step_name='gmail'",
    [runningId],
  );
  const running = await detailHtml(runningId, "queued");
  assert.match(running, /Gmail step running/);

  const initialRunningId = await fixtureRun("running");
  await step(initialRunningId, "calendar", "running", {
    externalId: "reserved-event",
  });
  const initialRunning = await detailHtml(initialRunningId, "queued");
  assert.doesNotMatch(initialRunning, /Gmail step running/);

  const initialGmailId = await fixtureRun("running");
  await step(initialGmailId, "calendar", "succeeded", {
    externalId: "confirmed-event",
  });
  await step(initialGmailId, "gmail", "running", { attemptCount: 1 });
  assert.doesNotMatch(
    await detailHtml(initialGmailId, "queued"),
    /Gmail step running/,
  );

  const rejected = await detailHtml(queuedId, "not_allowed");
  assert.match(rejected, /Gmail retry was not queued/);
  assert.doesNotMatch(
    rejected,
    /PRIVATE_ANSWER_SENTINEL|PRIVATE_EMAIL_BODY_SENTINEL/,
  );
});

test("Gmail retry action requires acknowledgment and rejects repeated posts", async () => {
  const id = await fixtureRun("partially_failed");
  await step(id, "filter", "succeeded");
  await step(id, "calendar", "succeeded", { externalId: "retained-event" });
  await step(id, "gmail", "uncertain", { uncertainSendSeen: true });
  const { retryGmailAction } = await import("../src/app/runs/[id]/actions");
  const redirectedTo = (suffix: string) => (error: unknown) =>
    error instanceof Error &&
    "digest" in error &&
    String(error.digest).includes(suffix);
  await assert.rejects(
    retryGmailAction(id, new FormData()),
    redirectedTo("retry=warning_required"),
  );
  const invalid = new FormData();
  invalid.set("acknowledgeDuplicateRisk", "true");
  await assert.rejects(
    retryGmailAction(id, invalid),
    redirectedTo("retry=warning_required"),
  );
  const duplicated = new FormData();
  duplicated.append("acknowledgeDuplicateRisk", "yes");
  duplicated.append("acknowledgeDuplicateRisk", "yes");
  await assert.rejects(
    retryGmailAction(id, duplicated),
    redirectedTo("retry=warning_required"),
  );
  const pending = await db.query(
    "SELECT state FROM step_run WHERE run_id = $1 AND step_name = 'gmail'",
    [id],
  );
  assert.equal(pending.rows[0].state, "uncertain");
  const confirmed = new FormData();
  confirmed.set("acknowledgeDuplicateRisk", "yes");
  await assert.rejects(
    retryGmailAction(id, confirmed),
    redirectedTo("retry=queued"),
  );
  await assert.rejects(
    retryGmailAction(id, confirmed),
    redirectedTo("retry=not_allowed"),
  );
  const result = await db.query(
    "SELECT state, retry_mode FROM step_run WHERE run_id = $1 AND step_name = 'gmail'",
    [id],
  );
  assert.deepEqual(result.rows[0], { state: "pending", retry_mode: "manual" });
});

test("a definite Gmail rejection can be queued without an acknowledgment", async () => {
  const id = await fixtureRun("partially_failed");
  await step(id, "filter", "succeeded");
  await step(id, "calendar", "succeeded", { externalId: "retained-event" });
  await step(id, "gmail", "failed");
  const { retryGmailAction } = await import("../src/app/runs/[id]/actions");
  await assert.rejects(
    retryGmailAction(id, new FormData()),
    (error: unknown) =>
      error instanceof Error &&
      "digest" in error &&
      String(error.digest).includes("retry=queued"),
  );
  const result = await db.query(
    "SELECT state FROM step_run WHERE run_id = $1 AND step_name = 'gmail'",
    [id],
  );
  assert.equal(result.rows[0].state, "pending");
});

test("a running Calendar step labels its reserved ID as planned", async () => {
  const id = await fixtureRun("running");
  await step(id, "filter", "succeeded", {
    summary: "Filter matched",
    attemptCount: 1,
  });
  await step(id, "calendar", "running", {
    externalId: "reserved-event",
    attemptCount: 1,
  });
  await step(id, "gmail", "pending");
  const html = await detailHtml(id);
  assert.match(html, /Running/);
  assert.match(html, /Planned ID:[\s\S]*reserved-event/);
  assert.doesNotMatch(html, /Event ID:[\s\S]*reserved-event/);
});

test("Gmail-first retry explains when Calendar will run", async () => {
  const { gmailStep, calendarStep } = await import("./workflow-fixtures");
  const id = await fixtureRun("failed");
  await db.query("UPDATE run SET config_snapshot=$2 WHERE id=$1", [
    id,
    {
      formId: "form-1",
      config: { version: 2, steps: [gmailStep, calendarStep] },
    },
  ]);
  await step(id, "gmail", "failed");
  await db.query("UPDATE step_run SET position=1 WHERE run_id=$1", [id]);
  await step(id, "calendar", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /Calendar will run after Gmail succeeds/);
  assert.doesNotMatch(html, /Gmail only|Gmail-only|event retained/);
});

test("Sheets shows the range and warns when retrying Gmail would append a row", async () => {
  const { gmailStep } = await import("./workflow-fixtures");
  const id = await fixtureRun("failed");
  const row = {
    name: "sheets",
    spreadsheetId: "demo",
    tab: "Leads",
    values: ["lead"],
  };
  await db.query("UPDATE run SET config_snapshot=$2 WHERE id=$1", [
    id,
    { formId: "form-1", config: { version: 2, steps: [gmailStep, row] } },
  ]);
  await step(id, "gmail", "failed");
  await step(id, "sheets", "skipped");
  const html = await detailHtml(id);
  assert.match(html, /Sheets will run after Gmail succeeds/);
  assert.doesNotMatch(html, /Retry Gmail only/);
  const complete = await fixtureRun("succeeded");
  await step(complete, "sheets", "succeeded", { externalId: "Leads!A1" });
  assert.match(await detailHtml(complete), /Updated range:.*Leads!A1/);
});

test("dashboard shows real workflow states, compact rows and all review counts", async () => {
  const { default: Home } = await import("../src/app/home/page");
  const render = async () =>
    renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));
  const { saveWorkflow, setWorkflowEnabled } =
    await import("../src/lib/workflows");
  const { gmailStep, metadataFor, config } =
    await import("./workflow-fixtures");
  const original = await db.query(
    "SELECT count(*)::int AS total FROM run WHERE state IN ('failed','partially_failed')",
  );
  const formId = "dashboard";
  const draft = await saveWorkflow(
    {
      name: "My draft",
      formId,
      editor: true,
      config: { version: 2, steps: [] },
    },
    db,
  );
  const paused = await saveWorkflow(
    { name: "My paused", formId, config, publish: true },
    db,
    metadataFor(formId),
  );
  await setWorkflowEnabled(paused.id, false, new Date(), db);
  const active = await saveWorkflow(
    {
      name: "New lead",
      formId,
      editor: true,
      publish: true,
      config: {
        version: 2,
        steps: [
          {
            name: "sheets",
            spreadsheetId: "private-id",
            tab: "Leads",
            values: ["{{name}}"],
          },
          gmailStep,
        ],
      },
    },
    db,
    metadataFor(formId),
  );
  await db.query(
    "UPDATE form_poll_state SET last_checked_at=now(),last_error='Forms polling failed' WHERE workflow_id=$1",
    [active.id],
  );
  const ids: string[] = [];
  for (const state of [
    "failed",
    "partially_failed",
    "queued",
    "running",
    "filtered_out",
    "succeeded",
  ]) {
    const added = await db.query<{ id: string }>(
      `INSERT INTO run(workflow_id,response_id,create_time,last_submitted_time,answers_json,config_snapshot,state,created_at)
 VALUES ($1,$2,now(),now(),'{"hidden":"PRIVATE_ANSWER"}','{}',$2,now()+$3*interval '1 minute') RETURNING id`,
      [active.id, state, ids.length + 1],
    );
    ids.push(added.rows[0].id);
  }
  await step(ids[1], "sheets", "uncertain", {
    errorCode: "sheets_outcome_unknown",
    errorMessage: "Check the spreadsheet",
  });
  const html = await render();
  assert.ok(html.includes("/workflows/" + draft.id));
  assert.match(html, /Active<\/dt><dd[^>]*>1<\/dd>/);
  assert.match(html, /Paused \/ draft<\/dt><dd[^>]*>2<\/dd>/);
  assert.match(html, /My draft.*Draft/);
  assert.match(html, /My paused.*Paused/);
  assert.match(html, /New lead.*Active/);
  assert.match(html, /Google Forms → Google Sheets → Gmail/);
  assert.match(html, /Forms polling failed/);
  assert.match(html, /Last checked/);
  assert.match(html, /Last modified/);
  assert.match(
    html,
    new RegExp(
      "Needs review</dt><dd[^>]*>" + (original.rows[0].total + 2) + "</dd>",
    ),
  );
  assert.match(html, /href="\/runs"/);
  assert.doesNotMatch(html, /Recent activity|>Refresh<|id="activity"/);
  assert.doesNotMatch(
    html,
    /PRIVATE_ANSWER|private-id|Payment follow-up|Live MVP/,
  );
  const { default: Runs } = await import("../src/app/runs/page");
  const history = renderToStaticMarkup(await Runs());
  assert.match(history, /New lead/);
  assert.ok(history.includes("/runs/" + ids[0]));
  assert.doesNotMatch(history, /PRIVATE_ANSWER|private-id/);
  const detail = await detailHtml(ids[5]);
  assert.match(detail, /New lead/);
  assert.ok(detail.includes("/workflows/" + active.id));
  assert.doesNotMatch(detail, /Replay|Retry workflow/);
});

test("runs from one poll use submission time before UUID for latest activity", async () => {
  const { listRunSummaries } = await import("../src/lib/runs");
  const first = await fixtureRun();
  const last = await fixtureRun();
  const older = "ffffffff-ffff-4fff-8fff-ffffffffffff";
  const newer = "00000000-0000-4000-8000-000000000001";
  await db.query(
    `UPDATE run SET created_at=now(),workflow_id=(SELECT workflow_id FROM run WHERE id=$1),
 id=CASE WHEN id=$1 THEN $3::uuid ELSE $4::uuid END,
 last_submitted_time=CASE WHEN id=$1 THEN now()-interval '5 minutes' ELSE now() END
 WHERE id IN ($1,$2)`,
    [first, last, older, newer],
  );
  const rows = (await listRunSummaries(db)).filter((r) =>
    [older, newer].includes(r.id),
  );
  assert.deepEqual(
    rows.map((r) => r.id),
    [newer, older],
  );
});
