import request from "next/headers";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ownerId, setSession } from "./owner-session";
import { Pool } from "pg";
import { google } from "googleapis";

function redirectsTo(path: string) {
  return (error: unknown) =>
    error instanceof Error &&
    "digest" in error &&
    String(error.digest).includes(";" + path + ";");
}

test("private pages and actions reject signed-out and non-owner sessions before side effects", async (t) => {
  const { default: Home } = await import("../src/app/home/page");
  const { default: New } = await import("../src/app/workflows/new/page");
  const { default: Edit } = await import("../src/app/workflows/[id]/page");
  const { default: Runs } = await import("../src/app/runs/page");
  const { default: Detail } = await import("../src/app/runs/[id]/page");
  const { changeConnection } = await import("../src/app/home/actions");
  const actions = await import("../src/app/workflows/actions");
  const { retryGmailAction } = await import("../src/app/runs/[id]/actions");
  const db = t.mock.method(Pool.prototype, "query", () => {
    throw Error("Unexpected read");
  });
  const writes = t.mock.method(Pool.prototype, "connect", () => {
    throw Error("Unexpected connection");
  });
  const forms = t.mock.method(
    google as { forms: (version: "v1") => unknown },
    "forms",
    () => {
      throw Error("Unexpected Forms call");
    },
  );
  const id = "11111111-1111-4111-8111-111111111111";
  const params = Promise.resolve({ id });
  const searchParams = Promise.resolve({});
  const form = new FormData();
  form.set("name", "test");
  form.set("formId", "demo");
  form.set("id", id);
  form.set("enabled", "true");
  for (const sub of [null, "someone-else", ownerId]) {
    await setSession(sub);
    if (sub === ownerId) delete process.env.AUTH_OWNER_SUB;
    try {
      await assert.rejects(
        New({ searchParams }),
        redirectsTo("/login?next=build"),
      );
      for (const call of [
        () => Home({ searchParams }),
        () => changeConnection(form),

        () => Edit({ params }),
        () => Runs(),
        () => Detail({ params }),
        () => actions.loadBuilderForm("demo"),
        () => actions.createWorkflow(form),
        () => actions.toggleWorkflow(form),
        () => actions.pauseCanvas(id),
        () => actions.deleteCanvas(id, true),
        () =>
          actions.saveCanvas({
            name: "test",
            formId: "demo",
            config: { version: 2, steps: [] },
            saveAs: "draft",
          }),
        () =>
          actions.saveCanvas({
            id,
            name: "test",
            formId: "demo",
            config: { version: 2, steps: [] },
            saveAs: "publish",
          }),
        () => retryGmailAction(id, form),
      ])
        await assert.rejects(call(), redirectsTo("/login"));
    } finally {
      process.env.AUTH_OWNER_SUB = ownerId;
    }
  }
  assert.equal(
    db.mock.callCount() + writes.mock.callCount() + forms.mock.callCount(),
    0,
  );
});

test("login offers only Google and redirects signed-in owners", async () => {
  await setSession(null);
  const { default: Login } = await import("../src/app/login/page");
  const { default: Signup } = await import("../src/app/signup/page");
  const html = renderToStaticMarkup(
    await Login({ searchParams: Promise.resolve({}) }),
  );
  assert.match(html, /Continue with Google/);
  assert.doesNotMatch(html, /password|Preview access|Sign up/i);
  await assert.rejects(Signup(), redirectsTo("/login"));
  await setSession();
  await assert.rejects(
    Login({ searchParams: Promise.resolve({}) }),
    redirectsTo("/home"),
  );
});

test("owner session survives refresh, discloses no Google tokens and stops after sign-out", async (t) => {
  const { auth, requireOwner, signOut } = await import("../src/auth");
  await setSession();
  assert.equal((await requireOwner()).name, "Demo Owner");
  assert.equal((await requireOwner()).email, "owner@example.com");
  assert.doesNotMatch(
    JSON.stringify(await auth()),
    /access_token|refresh_token|id_token|test-login-secret/,
  );
  const cleared: string[] = [];
  t.mock.method(request, "cookies", async () => ({
    set(name: string, value: string, options: { maxAge?: number }) {
      if (value === "" && options.maxAge === 0) cleared.push(name);
    },
  }));
  await signOut({ redirect: false, redirectTo: "/login" });
  assert.ok(cleared.includes("authjs.session-token"));
  await setSession(null);
  await assert.rejects(requireOwner(), redirectsTo("/login"));
});

test("owner identity is exact and missing configuration denies access", async () => {
  const { isOwner } = await import("../src/auth");
  assert.equal(isOwner(ownerId), true);
  for (const wrong of [null, undefined, "", "owner@example.com", ownerId + "0"])
    assert.equal(isOwner(wrong), false);
  delete process.env.AUTH_OWNER_SUB;
  try {
    assert.equal(isOwner(undefined), false);
    assert.equal(isOwner(ownerId), false);
  } finally {
    process.env.AUTH_OWNER_SUB = ownerId;
  }
});

test("build links return to the editor and legacy routes redirect", async () => {
  const { default: Login } = await import("../src/app/login/page");
  const { default: Overview } = await import("../src/app/mvp/page");
  const { default: Preview } = await import("../src/app/builder-preview/page");
  const { default: New } = await import("../src/app/workflows/new/page");
  assert.throws(Overview, redirectsTo("/home"));
  assert.throws(Preview, redirectsTo("/workflows/new"));
  await setSession();
  await assert.rejects(
    Login({ searchParams: Promise.resolve({ next: "build" }) }),
    redirectsTo("/workflows/new"),
  );
  await assert.rejects(
    Login({ searchParams: Promise.resolve({ next: "https://example.com" }) }),
    redirectsTo("/home"),
  );
  const editor = renderToStaticMarkup(
    await New({ searchParams: Promise.resolve({}) }),
  );
  assert.match(editor, /Publish/);
  assert.doesNotMatch(editor, /aria-label="Notes"|Test run|Step notes/);
});
