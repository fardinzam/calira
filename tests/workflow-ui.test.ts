import { setSession } from "./owner-session";
import cache from "next/cache";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Pool } from "pg";
import { google, forms_v1 } from "googleapis";
import { insertRunIfAbsent } from "../src/lib/runs";
import {
  getWorkflow,
  setWorkflowEnabled,
  saveWorkflow,
} from "../src/lib/workflows";
import { pollWorkflow } from "../src/worker/poll-forms";
import {
  config,
  calendarStep,
  gmailStep,
  metadataFor,
  questions,
} from "./workflow-fixtures";

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error("Missing TEST_DATABASE_URL");
process.env.DATABASE_URL = connectionString;
const db = new Pool({ connectionString });
before(async () => {
  await setSession();
});
after(() => db.end());

const actions = import("../src/app/workflows/actions");
async function dashboard() {
  const { default: Home } = await import("../src/app/home/page");
  return Home({ searchParams: Promise.resolve({}) });
}
const newWorkflowPage = import("../src/app/workflows/new/page");
const editWorkflowPage = import("../src/app/workflows/[id]/page");
const runsPage = import("../src/app/runs/page");
const runList = import("../src/app/runs/run-list");
const builderSave = import("../src/app/workflows/builder-save");

async function withFormApi(
  formId: string,
  requestTypeOptions: string[],
  run: () => Promise<void>,
  onRead?: () => void,
) {
  const directory = await mkdtemp(join(tmpdir(), "automator-ui-"));
  const tokenFile = join(directory, "token.json");
  await writeFile(tokenFile, JSON.stringify({ refresh_token: "test-token" }), {
    mode: 0o600,
  });
  const savedEnv = { ...process.env };
  const originalForms = google.forms;
  try {
    process.env.GOOGLE_CLIENT_ID = "test-client";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    process.env.GOOGLE_TOKEN_FILE = tokenFile;
    google.forms = (() => ({
      forms: {
        get: async ({ formId: requestedId }: { formId: string }) => {
          onRead?.();
          assert.equal(requestedId, formId);
          return {
            data: {
              formId,
              items: [
                {
                  title: "Name",
                  questionItem: {
                    question: {
                      questionId: "name",
                      required: true,
                      textQuestion: {},
                    },
                  },
                },
                {
                  title: "Email",
                  questionItem: {
                    question: {
                      questionId: "email",
                      required: true,
                      textQuestion: {},
                    },
                  },
                },
                {
                  title: "Request type",
                  questionItem: {
                    question: {
                      questionId: "request",
                      required: true,
                      choiceQuestion: {
                        type: "RADIO",
                        options: requestTypeOptions.map((value) => ({ value })),
                      },
                    },
                  },
                },
                {
                  title: "Date",
                  questionItem: {
                    question: {
                      questionId: "date",
                      required: true,
                      dateQuestion: { includeYear: true, includeTime: false },
                    },
                  },
                },
                {
                  title: "Time",
                  questionItem: {
                    question: {
                      questionId: "time",
                      required: true,
                      timeQuestion: { duration: false },
                    },
                  },
                },
                {
                  title: "Notes",
                  questionItem: {
                    question: {
                      questionId: "notes",
                      required: false,
                      textQuestion: { paragraph: true },
                    },
                  },
                },
              ],
            } satisfies forms_v1.Schema$Form,
          };
        },
      },
    })) as unknown as typeof google.forms;
    await run();
  } finally {
    google.forms = originalForms;
    process.env = savedEnv;
    await rm(directory, { recursive: true, force: true });
  }
}

function toggleData(id: string, enabled: boolean) {
  const data = new FormData();
  data.set("id", id);
  data.set("enabled", String(enabled));
  return data;
}

test("setup rejects blank values and shows a safe save error", async () => {
  const { createWorkflow } = await actions;
  const { default: NewWorkflow } = await newWorkflowPage;
  const marker = `ui-${crypto.randomUUID()}`;
  const form = new FormData();
  form.set("name", "  ");
  form.set("formId", marker);
  await assert.rejects(
    createWorkflow(form),
    (error: unknown) =>
      error instanceof Error &&
      "digest" in error &&
      String(error.digest).includes("/workflows/new?error=name"),
  );
  form.set("name", "Consultations");
  form.set("formId", "  ");
  await assert.rejects(
    createWorkflow(form),
    (error: unknown) =>
      error instanceof Error &&
      "digest" in error &&
      String(error.digest).includes("/workflows/new?error=formId"),
  );
  const saved = await db.query("SELECT id FROM workflow WHERE form_id = $1", [
    marker,
  ]);
  assert.equal(saved.rowCount, 0);

  const html = renderToStaticMarkup(
    await NewWorkflow({ searchParams: Promise.resolve({ error: "name" }) }),
  );
  assert.match(html, /Workflow name is required/);
  const saveErrorHtml = renderToStaticMarkup(
    await NewWorkflow({ searchParams: Promise.resolve({ error: "save" }) }),
  );
  assert.match(saveErrorHtml, /Could not save the workflow/);
  assert.match(html, /name="name"/);
  assert.match(html, /Google Forms/);
  assert.doesNotMatch(
    html,
    /GOOGLE_CLIENT_SECRET|refresh_token|GOOGLE_TOKEN_FILE/,
  );
});

test("setup saves an incomplete workflow and dashboard rejects enablement", async () => {
  const { createWorkflow, toggleWorkflow } = await actions;
  const marker = `ui-${crypto.randomUUID()}`;
  const form = new FormData();
  form.set("name", "  Consultations  ");
  form.set("formId", marker);
  await assert.rejects(createWorkflow(form), /NEXT_REDIRECT/);
  const workflow = (
    await db.query(
      "SELECT id, name, form_id, enabled FROM workflow WHERE form_id = $1",
      [marker],
    )
  ).rows[0];
  assert.equal(workflow.name, "Consultations");
  assert.equal(workflow.enabled, false);

  try {
    let html = renderToStaticMarkup(await dashboard());
    assert.ok(html.includes("/workflows/" + workflow.id));
    assert.match(html, /Draft/);

    const toggle = new FormData();
    toggle.set("id", workflow.id);
    toggle.set("enabled", "true");
    await assert.rejects(toggleWorkflow(toggle), /NEXT_REDIRECT/);
    assert.equal(
      (
        await db.query("SELECT enabled FROM workflow WHERE id = $1", [
          workflow.id,
        ])
      ).rows[0].enabled,
      false,
    );
    html = renderToStaticMarkup(await dashboard());
    assert.match(html, /Draft/);

    toggle.set("enabled", "false");
    await assert.rejects(toggleWorkflow(toggle), /NEXT_REDIRECT/);
    assert.equal(
      (
        await db.query("SELECT enabled FROM workflow WHERE id = $1", [
          workflow.id,
        ])
      ).rows[0].enabled,
      false,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [workflow.id]);
  }
});

test("run list always shows an empty state for no runs", async () => {
  const { default: RunList } = await runList;
  assert.match(
    renderToStaticMarkup(RunList({ runs: [] })),
    /No responses detected yet/,
  );
});

test("run page shows a detected queued response without answers", async () => {
  const { default: RunsPage } = await runsPage;
  const marker = `ui-${crypto.randomUUID()}`;
  const workflow = await saveWorkflow({ name: "UI runs", formId: marker }, db);
  try {
    const responseId = `response-${crypto.randomUUID()}`;
    await insertRunIfAbsent(
      workflow.id,
      {
        responseId,
        createTime: "2026-10-09T10:00:00.000Z",
        lastSubmittedTime: "2026-10-09T10:01:00.000Z",
        answers: { privateAnswer: "never-render-this-answer" },
      },
      db,
    );
    const html = renderToStaticMarkup(await RunsPage());
    const run = await db.query("SELECT id FROM run WHERE workflow_id = $1", [
      workflow.id,
    ]);
    assert.ok(html.includes(run.rows[0].id));
    assert.ok(html.includes(responseId));
    assert.match(renderToStaticMarkup(await dashboard()), /href="\/runs"/);
    assert.ok(html.includes("2026-10-09T10:01:00.000Z"));
    assert.match(html, /Detection history/);
    assert.doesNotMatch(
      html,
      /never-render-this-answer|Calendar event created|Email sent/,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [workflow.id]);
  }
});

test("builder saves a complete workflow and edits it with current Form metadata", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const formId = `ui-${crypto.randomUUID()}`;
  const metadata = metadataFor(formId);
  let reads = 0;
  const readMetadata = async (requestedId: string) => {
    assert.equal(requestedId, formId);
    reads++;
    return metadata;
  };
  const created = await saveBuilderWorkflow(
    { name: "Consultations", formId, config, saveAs: "complete" },
    db,
    readMetadata,
  );
  try {
    assert.equal(created.config?.calendarId, "primary");
    assert.equal(created.config?.timeZone, "America/Los_Angeles");
    assert.equal(reads, 1);
    const updated = await saveBuilderWorkflow(
      {
        id: created.id,
        name: "Updated consultations",
        formId,
        config: {
          ...config,
          gmail: { subject: "Thank you, {{name}}", body: "Request received." },
        },
        saveAs: "complete",
      },
      db,
      readMetadata,
    );
    assert.equal(updated.name, "Updated consultations");
    assert.deepEqual(updated.config?.gmail, {
      subject: "Thank you, {{name}}",
      body: "Request received.",
    });
    assert.equal(reads, 2);
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [created.id]);
  }
});

test("builder saves an incomplete draft without asking Google for metadata", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const formId = `ui-${crypto.randomUUID()}`;
  const draft = await saveBuilderWorkflow(
    {
      name: "Draft consultation",
      formId,
      config: { ...config, questions: { ...config.questions, notes: "" } },
      saveAs: "draft",
    },
    db,
    async () => {
      throw new Error("Draft unexpectedly fetched metadata");
    },
  );
  try {
    assert.equal(draft.enabled, false);
    assert.equal((draft.config?.questions as { notes: string }).notes, "");
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [draft.id]);
  }
});

test("builder rejects incomplete and invalid complete configurations before insertion", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const formId = `ui-${crypto.randomUUID()}`;
  const readMetadata = async () => metadataFor(formId);
  await assert.rejects(
    saveBuilderWorkflow(
      {
        name: "Incomplete",
        formId,
        config: { ...config, questions: { ...config.questions, email: "" } },
        saveAs: "complete",
      },
      db,
      readMetadata,
    ),
    /complete all required fields/i,
  );
  await assert.rejects(
    saveBuilderWorkflow(
      {
        name: "Bad template",
        formId,
        config: {
          ...config,
          gmail: { subject: "Hi {{unknown}}", body: "Thanks" },
        },
        saveAs: "complete",
      },
      db,
      readMetadata,
    ),
    /unknown message placeholder/i,
  );
  const found = await db.query("SELECT id FROM workflow WHERE form_id = $1", [
    formId,
  ]);
  assert.equal(found.rowCount, 0);
});

test("builder rejects missing workflow identity before reading Form metadata", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  await assert.rejects(
    saveBuilderWorkflow(
      { name: " ", formId: "form-1", config, saveAs: "complete" },
      db,
      async () => {
        throw new Error("Metadata should not be read for an invalid name");
      },
    ),
    /Workflow name is required/,
  );
});

test("builder rejects missing and unsupported Form questions", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const formId = `ui-${crypto.randomUUID()}`;
  const input = {
    name: "Consultations",
    formId,
    config,
    saveAs: "complete" as const,
  };
  await assert.rejects(
    saveBuilderWorkflow(input, db, async () => ({
      formId,
      questions: questions.filter((question) => question.id !== "date"),
    })),
    /requestedDate question does not match/i,
  );
  await assert.rejects(
    saveBuilderWorkflow(input, db, async () => ({
      formId,
      questions: questions.map((question) =>
        question.id === "email"
          ? { ...question, type: "unsupported" as const }
          : question,
      ),
    })),
    /email question does not match/i,
  );
});

test("new canvas starts with a single Forms trigger", async () => {
  const { default: NewWorkflow } = await newWorkflowPage;
  const html = renderToStaticMarkup(
    await NewWorkflow({ searchParams: Promise.resolve({}) }),
  );
  assert.match(html.split("<dialog")[0], /New response/);
  assert.match(html, /editor-left" data-open="false" inert/);
  assert.match(html, /editor-right" data-open="true"/);
  assert.match(html, /cursor-grab/);
  assert.match(html, /aria-label="Wheel action"/);
  assert.match(html, />Mouse<.*>Trackpad</);
  assert.doesNotMatch(html, /When this happens/);
  for (const label of ["Zoom out", "Zoom in", "Fit workflow", "Reset view"])
    assert.ok(html.includes(`aria-label="${label}"`));
  assert.match(html, /100%/);
  assert.match(html, /name="formId"/);
  assert.match(html, /Load questions/);
  assert.match(html, /Save draft/);
  assert.doesNotMatch(html, /Preview only|Preview publish|Test run/);
  assert.doesNotMatch(html, /Change trigger/);
  assert.doesNotMatch(html, /Notion|Stripe|Slack/);
  assert.match(html, /Create spreadsheet row/);
  assert.match(html, /Create event/);
  assert.match(html, /Send email/);
  assert.match(html, /aria-label="Undo"/);
  assert.doesNotMatch(
    html.split("<dialog")[0],
    /Project intake|Notion|Send email|Create event/,
  );
});

test("edit page shows the saved mapping after a database read", async () => {
  const { default: EditWorkflow } = await editWorkflowPage;
  const formId = `ui-${crypto.randomUUID()}`;
  const saved = await saveWorkflow(
    { name: "Consultations", formId, config },
    db,
    metadataFor(formId),
  );
  try {
    const html = renderToStaticMarkup(
      await EditWorkflow({ params: Promise.resolve({ id: saved.id }) }),
    );
    assert.match(html, /value="Consultations"/);
    assert.deepEqual(
      [...html.matchAll(/data-move-index="(\d+)"/g)].map((match) => match[1]),
      ["2", "3"],
    );
    assert.match(
      html.split("<dialog")[0],
      /New response[\s\S]*Filter[\s\S]*Create event[\s\S]*Send email/,
    );
    assert.doesNotMatch(html, /refresh_token|GOOGLE_CLIENT_SECRET/);
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [saved.id]);
  }
});

test("metadata and save actions return safe errors for blank setup", async () => {
  const { loadBuilderForm, saveCanvas } = await actions;
  assert.deepEqual(await loadBuilderForm(""), { error: "Form ID is required" });
  const result = await saveCanvas({
    name: " ",
    formId: "form-1",
    saveAs: "draft",
    config: { version: 2, steps: [] },
  });
  assert.equal(result.error, "Workflow name is required");
});

test("home presents workflow composition without the workspace panel", async () => {
  const { default: Home } = await import("../src/app/page");
  const html = renderToStaticMarkup(await Home());
  assert.match(html, /<nav[^>]+aria-label="Primary"/);
  assert.match(html, /id="how-it-works"/);
  assert.match(html, /id="integrations"/);
  assert.match(html, /id="examples"/);
  assert.doesNotMatch(html, /id="workspace"|Open current workspace/);
  assert.match(html, /Log in/);
  assert.doesNotMatch(
    html,
    /Sign up|View demo|Test ↗|Stripe|Slack|Trello|Notion|\/signup/,
  );
  assert.match(html, /integration-marquee/);
  assert.match(html, /drag-and-drop/i);
  assert.match(html, /Google Forms/);
  assert.match(html, /Sheets/);
  assert.match(html, /Google Calendar/);
  assert.match(html, /Gmail/);
  assert.match(html, /Build from scratch/);
  assert.doesNotMatch(html, /For consultation requests/i);
  assert.match(html, /href="\/workflows\/new"/);
  assert.doesNotMatch(html, /A small catalog\. A lot of ways/);
  assert.doesNotMatch(html, /You should know what your automation did/);
  assert.match(html, /FAQs/);
  assert.doesNotMatch(html, /Earlier queued runs remain detection history/);
  assert.doesNotMatch(html, /action-ready|appointment confirmed/i);
});

test("dashboard shows an empty state in an isolated schema without touching existing workflows", async () => {
  const schema = `ui_empty_${crypto.randomUUID().replaceAll("-", "")}`;
  await db.query(`CREATE SCHEMA "${schema}"`);
  const isolatedUrl = new URL(connectionString);
  isolatedUrl.searchParams.set("options", `-c search_path=${schema}`);
  const env = { ...process.env, DATABASE_URL: isolatedUrl.toString() };
  try {
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/db-migrate.ts"],
      {
        env,
        encoding: "utf8",
      },
    );
    const html = execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        'import { renderToStaticMarkup } from "react-dom/server"; import * as session from "./tests/owner-session.ts"; await session.default.setSession(); const page=await import("./src/app/home/page.tsx"); const Home = page.default.default; process.stdout.write(renderToStaticMarkup(await Home({searchParams:Promise.resolve({})})));',
      ],
      { env, encoding: "utf8" },
    );
    assert.match(html, /No workflows saved yet/);
    assert.match(html, /Search workflows/);
    assert.match(html, /href="\/workflows\/new"/);
  } finally {
    await db.query(`DROP SCHEMA "${schema}" CASCADE`);
  }
});

test("dashboard shows incomplete legacy workflow and rejects enable without Google access", async () => {
  const { toggleWorkflow } = await actions;
  const saved = await saveWorkflow(
    { name: "Legacy draft", formId: `ui-${crypto.randomUUID()}` },
    db,
  );
  try {
    const before = renderToStaticMarkup(await dashboard());
    assert.match(before, new RegExp(`href="/workflows/${saved.id}"`));
    assert.match(before, /Draft/);
    await assert.rejects(
      toggleWorkflow(toggleData(saved.id, true)),
      (error: unknown) =>
        error instanceof Error &&
        "digest" in error &&
        String(error.digest).includes("/home?error=incomplete"),
    );
    assert.equal(
      (await db.query("SELECT enabled FROM workflow WHERE id = $1", [saved.id]))
        .rows[0].enabled,
      false,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [saved.id]);
  }
});

test("dashboard and edit page show a complete workflow enabled and disabled after reload", async () => {
  const { default: EditWorkflow } = await editWorkflowPage;
  const { toggleWorkflow } = await actions;
  const formId = `ui-${crypto.randomUUID()}`;
  const saved = await saveWorkflow(
    { name: "Consultations", formId, config },
    db,
    metadataFor(formId),
  );
  try {
    let metadataReads = 0;
    await withFormApi(
      formId,
      ["Consultation", "Other"],
      async () => {
        await assert.rejects(
          toggleWorkflow(toggleData(saved.id, true)),
          /NEXT_REDIRECT/,
        );
        assert.equal(metadataReads, 1);
        assert.equal(
          (
            await db.query("SELECT enabled FROM workflow WHERE id = $1", [
              saved.id,
            ])
          ).rows[0].enabled,
          true,
        );
        const enabledHome = renderToStaticMarkup(await dashboard());
        assert.match(enabledHome, /Active/);
        assert.match(enabledHome, new RegExp(`href="/workflows/${saved.id}"`));
        const edit = renderToStaticMarkup(
          await EditWorkflow({ params: Promise.resolve({ id: saved.id }) }),
        );
        assert.match(edit, /Published/);
        assert.doesNotMatch(edit, /data-move-index="\d+"/);
        assert.match(edit, /aria-label="Fit workflow"/);
        assert.match(edit, /Pause/);
        await assert.rejects(
          toggleWorkflow(toggleData(saved.id, false)),
          /NEXT_REDIRECT/,
        );
        assert.equal(metadataReads, 1);
      },
      () => {
        metadataReads++;
      },
    );
    assert.equal(
      (await db.query("SELECT enabled FROM workflow WHERE id = $1", [saved.id]))
        .rows[0].enabled,
      false,
    );
    assert.match(renderToStaticMarkup(await dashboard()), /Paused/);
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [saved.id]);
  }
});

test("enable rejects a Form whose current choices no longer match the saved config", async () => {
  const { toggleWorkflow } = await actions;
  const formId = `ui-${crypto.randomUUID()}`;
  const saved = await saveWorkflow(
    { name: "Consultations", formId, config },
    db,
    metadataFor(formId),
  );
  try {
    await withFormApi(formId, ["Other"], async () => {
      await assert.rejects(
        toggleWorkflow(toggleData(saved.id, true)),
        (error: unknown) =>
          error instanceof Error &&
          "digest" in error &&
          String(error.digest).includes("/home?error=configuration"),
      );
    });
    assert.equal(
      (await db.query("SELECT enabled FROM workflow WHERE id = $1", [saved.id]))
        .rows[0].enabled,
      false,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id = $1", [saved.id]);
  }
});

test("ordered drafts round-trip without Google and only paused workflows can be edited", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const input = {
    name: "Demo",
    formId: "demo",
    saveAs: "draft" as const,
    config: { version: 2, steps: [gmailStep] },
  };
  const offline = async (): Promise<never> => {
    throw Error("Unexpected Google read");
  };
  const { id } = await saveBuilderWorkflow(input, db, offline);
  try {
    const partial = { version: 2, steps: [{ ...gmailStep, body: "" }] };
    await saveBuilderWorkflow({ ...input, id, config: partial }, db, offline);
    assert.deepEqual((await getWorkflow(id, db))?.config, partial);
    await assert.rejects(
      saveBuilderWorkflow(
        { ...input, id, config: { version: 2, steps: [gmailStep, gmailStep] } },
        db,
        offline,
      ),
      /once/,
    );
    await saveBuilderWorkflow({ ...input, id }, db, offline);
    await setWorkflowEnabled(id, true, new Date(), db, metadataFor("demo"));
    await assert.rejects(
      saveBuilderWorkflow({ ...input, id, config: partial }, db, offline),
      /Pause/,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [id]);
  }
});

test("publish validates fresh questions and atomically starts polling", async () => {
  const { saveBuilderWorkflow } = await builderSave;
  const input = {
    name: "Published",
    formId: "demo",
    config: { version: 2, steps: [gmailStep] },
    saveAs: "publish" as const,
  };
  const read = async () => metadataFor("demo");
  const saved = await saveBuilderWorkflow(input, db, read);
  try {
    assert.equal(saved.enabled, true);
    assert.ok(saved.enabledAt);
    assert.deepEqual(saved.cursorAt, saved.enabledAt);
    await setWorkflowEnabled(saved.id, false, new Date(), db);
    const edit = { ...input, id: saved.id, name: "Edited" };
    await assert.rejects(
      saveBuilderWorkflow(edit, db, async () => ({
        formId: "demo",
        questions: [],
      })),
      /incompatible/,
    );
    const paused = await getWorkflow(saved.id, db);
    assert.equal(paused?.name, input.name);
    assert.equal(paused?.enabled, false);
    const updated = await saveBuilderWorkflow(edit, db, read);
    assert.ok(
      updated.enabled &&
        updated.enabledAt &&
        updated.enabledAt > saved.enabledAt,
    );
    assert.deepEqual(updated.cursorAt, updated.enabledAt);
    await assert.rejects(saveBuilderWorkflow(edit, db, read), /Pause/);
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [saved.id]);
  }
});

test("delete requires confirmation and a paused workflow without history", async () => {
  const { deleteCanvas } = await actions;
  const { default: Edit } = await editWorkflowPage;
  const { id } = await saveWorkflow(
    { name: "Disposable", formId: "demo", config },
    db,
    metadataFor("demo"),
  );
  const render = async () =>
    renderToStaticMarkup(await Edit({ params: Promise.resolve({ id }) }));
  try {
    assert.match(await render(), /Delete draft/);
    assert.ok((await deleteCanvas(id, false)).error);
    await setWorkflowEnabled(id, true, new Date(), db, metadataFor("demo"));
    assert.ok((await deleteCanvas(id, true)).error);
    await setWorkflowEnabled(id, false, new Date(), db);
    await db.query(
      "INSERT INTO run(workflow_id,response_id,create_time,last_submitted_time,answers_json) VALUES($1,'response',now(),now(),'{}')",
      [id],
    );
    assert.doesNotMatch(await render(), /Delete draft/);
    assert.ok((await deleteCanvas(id, true)).error);
    assert.equal(
      (await db.query("SELECT 1 FROM run WHERE workflow_id=$1", [id])).rowCount,
      1,
    );
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [id]);
  }
  const draft = await saveWorkflow({ name: "Unused", formId: "demo" }, db);
  try {
    assert.equal((await deleteCanvas(draft.id, true)).deleted, true);
    assert.equal(await getWorkflow(draft.id, db), null);
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [draft.id]);
  }
});

test("canvas saves a draft, reorders, publishes and ignores submissions during pause", async (t) => {
  const invalidate = t.mock.method(cache, "revalidatePath", () => {});
  const { saveCanvas, pauseCanvas } = await actions;
  const { default: Edit } = await editWorkflowPage;
  const formId = "canvas-test";
  const input = {
    name: "Bookings",
    formId,
    config: { version: 2, steps: [gmailStep, calendarStep] },
    saveAs: "draft" as const,
  };
  const { id } = await saveCanvas(input);
  assert.ok(id);
  try {
    const html = renderToStaticMarkup(
      await Edit({ params: Promise.resolve({ id }) }),
    ).split("<dialog")[0];
    assert.match(html, /Send email[\s\S]*Create event/);
    const publish = {
      ...input,
      id,
      config: { version: 2, steps: [calendarStep, gmailStep] },
      saveAs: "publish" as const,
    };
    await withFormApi(formId, ["Consultation"], async () => {
      for (const step of [
        { ...calendarStep, dateQuestionId: "time" },
        { ...gmailStep, subject: "{{removed}}" },
        { ...gmailStep, body: "" },
      ]) {
        const result = await saveCanvas({
          ...publish,
          config: { version: 2, steps: [step] },
        });
        assert.ok(result.error);
        assert.equal(result.metadata?.formId, formId);
        assert.deepEqual((await getWorkflow(id, db))?.config, input.config);
      }
      assert.equal((await saveCanvas(publish)).enabled, true);
      assert.deepEqual((await getWorkflow(id, db))?.config, publish.config);
      assert.equal(
        invalidate.mock.calls.at(-1)?.arguments[0],
        `/workflows/${id}`,
      );
      assert.equal((await saveCanvas({ ...input, id })).needsPause, true);
      invalidate.mock.resetCalls();
      assert.equal((await pauseCanvas(id)).paused, true);
      assert.equal(
        invalidate.mock.calls.at(-1)?.arguments[0],
        `/workflows/${id}`,
      );
      const paused = new Date().toISOString();
      while (Date.now() <= Date.parse(paused))
        await new Promise((resolve) => setTimeout(resolve, 1));
      assert.equal((await saveCanvas(publish)).enabled, true);
      const resumed = new Date().toISOString();
      await pollWorkflow(
        id,
        {
          async listFormResponses() {
            return {
              responses: [paused, resumed].map((createTime) => ({
                responseId: createTime,
                createTime,
                lastSubmittedTime: resumed,
                answers: {},
              })),
            };
          },
        },
        db,
      );
      const runs = await db.query(
        "SELECT response_id,config_snapshot FROM run WHERE workflow_id=$1",
        [id],
      );
      assert.deepEqual(runs.rows, [
        {
          response_id: resumed,
          config_snapshot: { formId, config: publish.config },
        },
      ]);
    });
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [id]);
  }
});

test("Sheets draft reopens with ordered values and publishes before Gmail", async (t) => {
  t.mock.method(cache, "revalidatePath", () => {});
  const { saveCanvas } = await actions;
  const { default: Edit } = await editWorkflowPage;
  const formId = "sheets-demo";
  const row = {
    name: "sheets",
    spreadsheetId: "abc",
    tab: "New leads",
    values: ["{{name}}", "New"],
  };
  const config = { version: 2, steps: [row, gmailStep] };
  const input = { name: "New leads", formId, config };
  const { id } = await saveCanvas({
    ...input,
    saveAs: "draft",
    config: { version: 2, steps: [{ ...row, values: [""] }] },
  });
  assert.ok(id);
  try {
    const html = renderToStaticMarkup(
      await Edit({ params: Promise.resolve({ id }) }),
    ).split("<dialog")[0];
    assert.match(html, /Create spreadsheet row/);
    await withFormApi(formId, ["Consultation"], async () => {
      assert.equal(
        (await saveCanvas({ ...input, id, saveAs: "publish" })).enabled,
        true,
      );
    });
    assert.deepEqual((await getWorkflow(id, db))?.config, config);
  } finally {
    await db.query("DELETE FROM workflow WHERE id=$1", [id]);
  }
});

test("templates preserve step order without copying workflow data", async () => {
  const { templatePath, templateSteps } =
    await import("../src/lib/workflow-templates");
  const template = templatePath([
    "Google Forms",
    "Filter",
    "Gmail",
    "Google Calendar",
  ]);
  assert.equal(template, "filter,gmail,calendar");
  for (const invalid of [
    "gmail,gmail",
    "gmail,filter",
    "constructor",
    "gmail,recipient@example.com",
    "leads",
    ["gmail"],
  ])
    assert.equal(templateSteps(invalid), undefined);
  const { default: New } = await newWorkflowPage;
  const html = renderToStaticMarkup(
    await New({ searchParams: Promise.resolve({ template }) }),
  ).split("<dialog")[0];
  assert.match(html, /Untitled workflow/);
  assert.match(
    html,
    /New response[\s\S]*Filter[\s\S]*Send email[\s\S]*Create event/,
  );
  assert.doesNotMatch(html, /value="primary"|>Pause</);
});
