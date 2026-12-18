import { readOrderedConfig } from "../workflow-config";
import { stat, writeFile, rm } from "node:fs/promises";
import type { Pool } from "pg";

import { appNames } from "../workflow-templates";
export function workflowApps(config: Record<string, unknown> | null) {
  if (!config) return ["Google Forms"];
  if (!("version" in config))
    return ["Google Forms", "Filter", "Google Calendar", "Gmail"];
  const steps = readOrderedConfig(config, undefined, true).steps;
  return ["Google Forms", ...steps.map((step) => appNames[step.name])];
}

// One local marker per app, next to the shared worker token. Never edit the token.
function marker(app: string) {
  const apps = ["Google Forms", "Google Calendar", "Google Sheets", "Gmail"];
  if (!apps.includes(app) || !process.env.GOOGLE_TOKEN_FILE)
    throw Error("Invalid connection");
  return (
    process.env.GOOGLE_TOKEN_FILE + "." + app.replaceAll(" ", "-") + ".disabled"
  );
}

export async function isDisconnected(app: string) {
  if (!process.env.GOOGLE_TOKEN_FILE) return false;
  try {
    await stat(marker(app));
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw e;
  }
}

export async function checkConnected(app: string) {
  if (await isDisconnected(app))
    throw Error(
      "Reconnect " + app + " in Manage connections before continuing.",
    );
}

export async function checkWorkflowApps(
  config: Record<string, unknown> | null,
) {
  for (const app of workflowApps(config))
    if (app !== "Filter") await checkConnected(app);
}

export async function setConnection(db: Pool, app: string, connect: boolean) {
  const path = marker(app);
  if (connect) {
    await rm(path, { force: true });
    return true;
  }
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // Serialize the active-workflow check with publishing.
    await client.query("LOCK TABLE workflow IN SHARE ROW EXCLUSIVE MODE");
    const { rows } = await client.query(
      "SELECT config_json FROM workflow WHERE enabled UNION ALL SELECT config_snapshot->'config' FROM run WHERE state='running'",
    );
    const blocked = rows.some((row) =>
      workflowApps(row.config_json).includes(app),
    );
    if (!blocked) await writeFile(path, "", { flag: "a" });
    await client.query("COMMIT");
    return !blocked;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
