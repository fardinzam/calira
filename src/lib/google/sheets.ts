import { google } from "googleapis";
import type { ActionResult } from "../run-execution";
import { getGoogleAuth } from "./auth";

export const uncertainRow = {
  ok: false,
  certainty: "unknown",
  code: "sheets_outcome_unknown",
  message:
    "The row may have been added. Check the spreadsheet before trying again.",
} as const;

export async function appendRow(
  spreadsheetId: string,
  tab: string,
  values: string[],
): Promise<ActionResult<{ updatedRange: string }>> {
  const auth = await getGoogleAuth("Google Sheets").catch(() => null);
  if (!auth)
    return {
      ok: false,
      certainty: "rejected",
      code: "sheets_auth_unavailable",
      message: "Sheets authorization is unavailable",
    };
  const api = google.sheets({ version: "v4", auth });
  try {
    const { data } = await api.spreadsheets.values.append(
      {
        spreadsheetId,
        range: "'" + tab.replaceAll("'", "''") + "'!A1",
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [values] },
      },
      { retry: false, timeout: 15000 },
    );
    const updatedRange = data.updates?.updatedRange;
    if (updatedRange && data.updates?.updatedRows === 1)
      return { ok: true, value: { updatedRange } };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response
      ?.status;
    if (status && [400, 401, 403, 404, 429].includes(status))
      return {
        ok: false,
        certainty: "rejected",
        code: "sheets_rejected",
        message: `Sheets rejected the row (HTTP ${status}). Check the spreadsheet ID, tab and access.`,
      };
  }
  return uncertainRow;
}
