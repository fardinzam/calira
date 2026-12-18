import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OAuth2Client } from "google-auth-library";
import { googleConnectionStatus, googleScopes } from "../src/lib/google/auth";

test("workflow permissions distinguish missing, partial, expired and unavailable access", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "connection-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "token.json");
  Object.assign(process.env, {
    GOOGLE_TOKEN_FILE: file,
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    GOOGLE_SENDER_EMAIL: "owner@example.com",
  });
  assert.equal((await googleConnectionStatus()).status, "reconnect");
  await writeFile(
    file,
    JSON.stringify({ refresh_token: "private-test-token" }),
  );
  const access = t.mock.method(
    OAuth2Client.prototype,
    "getAccessToken",
    async () => ({ token: "private-access-token" }),
  );
  let scopes = googleScopes;
  t.mock.method(OAuth2Client.prototype, "getTokenInfo", async () => ({
    scopes,
  }));
  const connected = await googleConnectionStatus();
  assert.equal(connected.status, "connected");
  assert.equal(connected.apps.length, 4);
  assert.ok(connected.apps.every((app) => app.authorized));
  assert.doesNotMatch(JSON.stringify(connected), /private-/);
  scopes = scopes.filter((scope) => !scope.endsWith("forms.body.readonly"));
  const partial = await googleConnectionStatus();
  assert.equal(partial.status, "reconnect");
  assert.deepEqual(
    partial.apps.filter((app) => !app.authorized).map((app) => app.name),
    ["Google Forms"],
  );
  access.mock.mockImplementation(async () => {
    throw Object.assign(new Error("private-error"), {
      response: { data: { error: "invalid_grant" } },
    });
  });
  assert.equal((await googleConnectionStatus()).status, "reconnect");
  access.mock.mockImplementation(async () => {
    throw new Error("network");
  });
  assert.equal((await googleConnectionStatus()).status, "unavailable");
});
