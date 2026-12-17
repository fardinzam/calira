import assert from "node:assert/strict";
import test from "node:test";
import { google } from "googleapis";
import { appendRow } from "../src/lib/google/sheets";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("append sends one literal row to a quoted tab without retries", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "calira-sheets-"));
  const tokenFile = join(directory, "token.json");
  const env = process.env;
  t.after(async () => {
    process.env = env;
    await rm(directory, { recursive: true, force: true });
  });
  await writeFile(tokenFile, JSON.stringify({ refresh_token: "fake" }));
  process.env = {
    ...env,
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    GOOGLE_TOKEN_FILE: tokenFile,
  };
  let failure = 0;
  const append = t.mock.fn(async (...args: unknown[]) => {
    assert.equal(args.length, 2);
    if (failure) throw { response: { status: failure } };
    return {
      data: { updates: { updatedRange: "Leads!A1:B1", updatedRows: 1 } },
    };
  });
  t.mock.method(
    google as { sheets: (version: "v4") => unknown },
    "sheets",
    () => ({
      spreadsheets: { values: { append } },
    }),
  );
  const run = () => appendRow("test", "Sam's leads", ["=2+2", "lead"]);
  assert.deepEqual(await run(), {
    ok: true,
    value: { updatedRange: "Leads!A1:B1" },
  });
  assert.deepEqual(append.mock.calls[0].arguments, [
    {
      spreadsheetId: "test",
      range: "'Sam''s leads'!A1",
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [["=2+2", "lead"]] },
    },
    { retry: false, timeout: 15000 },
  ]);
  for (const [status, certainty] of [
    [403, "rejected"],
    [408, "unknown"],
  ] as const) {
    failure = status;
    const result = await run();
    assert.ok(!result.ok);
    assert.equal(result.certainty, certainty);
  }
  assert.equal(append.mock.callCount(), 3);
});
