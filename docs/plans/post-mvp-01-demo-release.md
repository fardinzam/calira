# Calira demo release implementation plan

**Status** — Tasks 01 through 03 were verified on December 16, 2026 and Task 04 on December 17. Task 04B passed the physical trackpad check on December 17. Task 05 passed with synthetic responses and live Google writes on December 17. Task 06 passed on December 17. Task 07 passed with live Google sign-in on December 17. Task 08 is implemented with the final laptop walkthrough pending. Task 09 passed the Thursday live workflow checks. Friday’s final walkthrough and owner review remain pending. Task 10 is optional and deferred until after Friday's demo.

**Goal** — By Thursday night, December 17, 2026, the owner can sign in, build a workflow from scratch, publish it, submit a Google Form and inspect the real results. Rehearse Friday morning before the December 18 afternoon demo.

**Architecture** — The existing Next.js app saves an ordered list of steps in PostgreSQL. One Node.js worker checks Forms, saves each new submission and runs the steps in order. The dashboard reads the results from the same database.

**Stack** — TypeScript, React, Next.js, Tailwind, PostgreSQL with `pg`, `googleapis` and one authentication library for Google sign-in.

**Scope** — Follow the [product direction](../product.md) and post-MVP roadmap. This plan covers the first composition increment and one new integration. Use the [MVP architecture](../architecture.md) and [decision log](../decisions.md) for existing recovery behavior.

## What to demonstrate

| Workflow              | Steps the owner chooses           | Visible result                                                                                  |
| --------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------- |
| Lead capture          | Forms → Sheets → Gmail            | One row with the lead's details and one personalized email                                      |
| Appointment booking   | Forms → Filter → Calendar → Gmail | A qualifying request creates an event and sends confirmation. Other requests skip both actions. |
| Priority notification | Forms → Filter → Gmail            | Only a high-priority submission sends a message. No date or Calendar setup required.            |

Build these through the same editor. Each example is a test of what the user can compose. Keep example names and business rules out of the worker.

## Scope and constraints

- Run locally for one owner. Keep the app private. Use controlled Forms, an owner-owned calendar, a test spreadsheet and an inbox the owner controls.
- Reuse the canvas, Server Actions, PostgreSQL queue, polling loop and Google clients. A loop with a switch on the step name is enough. Skip graph libraries, a plugin system, a separate queue and infrastructure changes.
- Keep Google sign-in for Calira separate from the worker's Google Workspace permissions. Signing out closes the workspace session. Published workflows keep running.
- Defer public signup, other login providers, additional apps, a Sheets trigger, repeated actions, branching, delays and mapping outputs from earlier actions. Advertise mapping from Form answers only.
- Read the installed Next.js guides relevant to each change. Use the existing Node test runner and a **separate disposable** `TEST_DATABASE_URL`. Never run automated tests against the demo database. Keep secrets, Form answers and private Google IDs out of logs and evidence.
- The owner requested task 01 directly. This document alone authorizes no changes, live sends, hosting or Git actions. The MVP milestone 04 record still lists owner review as pending. Preserve the original acceptance evidence.

## Decisions that keep the code small

**One workflow, one ordered list.** Keep the existing workflow name, Form ID and enabled flag. Store the optional filter and selected actions in `workflow.config_json`. Keep the trigger in `form_id` so the existing poller still knows what to fetch. For example, a priority notification could save this configuration.

```json
{
  "version": 2,
  "steps": [
    { "name": "filter", "questionId": "q1", "equals": "High" },
    {
      "name": "gmail",
      "to": "owner@example.com",
      "subject": "Priority request from {{q2}}",
      "body": "{{q3}}"
    }
  ]
}
```

The example IDs stand for real question IDs returned by Forms. Show question titles in the editor and save IDs so renaming a question preserves the mapping. A simple text replacement handles placeholders. Never evaluate code or expressions.

| Step     | Inputs                                                                 | Rule                                                                                                   |
| -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Forms    | Form ID and loaded questions                                           | Exactly one trigger, always first                                                                      |
| Filter   | Question and comparison text                                           | Optional, directly after Forms. Continue on exact equality.                                            |
| Gmail    | Recipient, subject, plain-text body                                    | One recipient. Use the configured sender.                                                              |
| Calendar | Calendar ID, title, date question, time question, optional description | Default to `primary`. Keep the existing 60-minute duration and `America/Los_Angeles` timezone visible. |
| Sheets   | Spreadsheet ID, tab, ordered column values                             | Append one row using the order shown in the editor.                                                    |

Allow one to three actions in any order, each at most once. This lets `step_name` remain the stable ID within a run. Store the position separately so moving Gmail before Calendar changes execution and display order. Use literal text or Form placeholders in text fields. Select compatible question types for dates and times.

**Draft and publish.** Require a name and Form ID to save a draft. Allow incomplete steps while disabled. Publishing validates the saved inputs against fresh Form metadata and enables polling only on success. Pause before editing an active workflow. Re-enabling starts from the new enable time. Previously queued work resumes with its original snapshot.

## Review focus

| Risk                                               | Proof                                                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| An old submission sends during setup               | Inspect pending work before starting the worker in 02. Verify the enable baseline in 04. |
| A renamed or removed question breaks a mapping     | Verify rename, removal and incompatible types in 03 and 04.                              |
| Reordering changes the wrong run                   | Edit after a run is queued and compare its saved order with the next run in 03.          |
| Panning accidentally moves a step                  | Check background dragging and step reordering at different zoom levels in 04B.           |
| A crash duplicates an email, event or row          | Simulate an interrupted call and restart in 03 and 05.                                   |
| A signed-out visitor can invoke an action directly | Test protected pages and Server Actions independently in 07.                             |

## Commit workflow

Before starting each task, split it into small, independently checkable subtasks. State the exact commit count, proposed titles, files, changes and verification for each. Update the breakdown before changing scope.

Keep each subtask and its tests together. Review the changes, obtain a separate read-only critic review and resolve findings before staging. Follow the owner's Git instructions for committing and pushing each reviewed subtask. Keep local secrets, database contents and backups out of Git.

## Implementation order

Work through the milestones in order. For each behavior change, add the failing case first, confirm the failure, implement the smallest fix and rerun the focused tests. For example, run `npx tsx --test tests/execute-runs.test.ts` with the test database configured. Check off work only after recording the result.

### 01 · Restore PostgreSQL connectivity

**Start with** `src/lib/db.ts`, `scripts/db-migrate.ts`, `.env.example`, `db/001_init.sql` through `db/005_gmail_uncertainty.sql` and `tests/migration.test.ts`.

- [x] Reproduced the unavailable overview at `/mvp`. PostgreSQL accepted connections on localhost port 5432. The configured role and database matched the existing password file. A read-only query worked when given its path. The worker stayed stopped.
- [x] Set `PGPASSFILE=.secrets/pgpass` in the ignored, owner-only `.env.local`. The app and worker now find the existing password without copying it. For migrations run from the repository root with both `DATABASE_URL` and `PGPASSFILE` in the process environment. The equivalent local command is `node --env-file=.env.local --import tsx scripts/db-migrate.ts`.
- [x] Found migrations 001–002. Saved a private custom-format backup outside the repository and checked its table list. Ran `npm run db:migrate` twice with the local environment loaded. The first run applied 003–005 and the second applied nothing. Compared all original workflow, polling and run fields before and after. They were unchanged.
- [x] Verified versions 001–005, HTTP 200 with expected data on `/mvp`, `/runs` and a run detail page, and read-only access using the worker's environment. All four tests in `tests/migration.test.ts` passed on a separate disposable database, removed afterward.

**Starting point for 02** — Five workflows are disabled. The three older runs lack configuration snapshots and cannot execute actions. Use fresh submissions after enabling the controlled example. The installed `pg` version warns that automatic password-file loading will be removed in v9. Revisit the local credential setup before that upgrade.

### 02 · Prove the original workflow still works

**Start with** `scripts/google-authorize.ts`, `src/lib/google/auth.ts`, `src/lib/google/form-metadata.ts`, `src/worker/index.ts` and `src/worker/poll-forms.ts`.

#### 02A · Verify Google authorization and API access

- [x] Renewed the expired grant after Google returned `invalid_grant`. Verified a fresh access token, both Forms read permissions, owned Calendar event access and Gmail send permission. Next.js and the worker load the same Google settings. The token file is owner-only.
- [x] Confirmed owner access to the primary calendar and checked the configured sender against its title. Gmail delivery still needs an inbox check in 02B.
- [x] Read Form metadata and verified response-list access. The two accessible Forms in the active database each have one question. Located the six-question consultation Form in the Milestone 04 acceptance database and validated its saved mapping against current questions. Both database checks were read-only.
- [x] Ran `node --import tsx --test tests/google-auth-config.test.ts tests/form-metadata.test.ts tests/forms-client.test.ts tests/calendar.test.ts tests/gmail.test.ts`. All 39 tests passed. The worker stayed stopped. No events were created or messages sent.

#### 02B · Verify form ingestion and workflow execution

- [x] Verified that the active database had no enabled workflows or executable runs. Copied the validated consultation configuration into a separate local workflow and enabled only that copy. Left the archived workflow disabled.
- [x] Submitted two fresh Google Form responses after enabling. Verified exactly one match, the owner's primary calendar and the owner's inbox as recipient before running `npm run worker:once`. The owner authorized these two destinations for this test. Sheets was outside this check.
- [x] Verified one successful run with one attempt per step. Read back the event by its saved ID and checked the title, notes and one-hour time slot. Matched the saved Gmail message ID to the received inbox message. The other run was filtered out with zero Calendar or Gmail attempts.

#### 02C · Verify duplicate prevention and recovery

- [x] Repeated `npm run worker:once` in a fresh process. The original two runs retained their IDs, outcomes, step states, attempt counts and external IDs. Started, stopped and restarted a separate production build on localhost. Both run details remained accessible with the expected statuses.
- [x] Paused the copy, submitted a nonmatching response and ran the worker. No run appeared. Resumed polling and submitted another nonmatching response. Only the post-resume response produced a run, verified by response ID. Both external steps were skipped.
- [x] Repeated the worker cycle and confirmed the same three runs, one calendar event and one inbox message. Left the test workflow paused and the worker stopped. The test event uses a past time to avoid reminders.
- [x] Ran `npm run db:migrate` and `npm test` on a separate disposable database. All 160 tests passed, including simulated failures and recovery. Removed the test database. Live restart checks covered completed runs. No live send was deliberately interrupted.

### 03 · Make the worker follow the saved steps

This is the largest change. Prove each part independently before connecting the canvas.

**A. Configuration and mapping** — `src/lib/workflow-config.ts`, `src/lib/response-mapping.ts`, `src/lib/workflows.ts`, `src/lib/runs.ts`, `tests/workflow-config.test.ts`, `tests/response-mapping.test.ts`, `tests/workflows.test.ts` and `tests/workflow-fixtures.ts`.

- [x] Define the versioned list as `OrderedWorkflowConfig`. Keep `WorkflowConfig` for the consultation editor and accept both through `SavedConfig`. Use a TypeScript union for the allowed step shapes. Extend `validateWorkflowConfig(value: unknown, form: FormMetadata): SavedConfig` to reject duplicate actions, misplaced filters, unsupported fields, unknown placeholders and missing inputs for selected steps only.
- [x] Read old consultation configurations as the equivalent ordered steps. Translate old placeholder names using the stored question IDs. Keep old drafts editable, old snapshots unchanged and runs without snapshots as history only.
- [x] Test a two-question Form sending Gmail alone, Calendar without a sender address, a renamed question retaining its ID, and a deleted question blocking publication. Evaluate the filter first, then validate all selected action inputs before the first external write.

**B. Storage and execution** — `db/006_ordered_steps.sql`, `scripts/db-migrate.ts`, `src/lib/run-execution.ts`, `src/worker/execute-runs.ts`, `tests/migration.test.ts`, `tests/run-execution.test.ts` and `tests/execute-runs.test.ts`.

- [x] Add a position to `step_run`, backfill existing rows in Filter → Calendar → Gmail order and allow `sheets` in the name constraint. Keep the current primary key. Register migration 006 and test both fresh and populated databases, including a second migration run.
- [x] Create only the saved steps when claiming a run. Replace fixed predecessor checks in claiming, starting, completing, retrying and displaying steps. Read order from the run snapshot, including queued runs that have no step rows yet.
- [x] Run the first unfinished step when due. Skip confirmed successes, stop on failure and finish when the last action succeeds. A filter mismatch marks remaining actions skipped. An action failure after an earlier successful action is a partial failure. A successful filter alone does not count as an external action.
- [x] Preserve the worker lock, response deduplication, scheduled retries for definite rate-limit rejections, Calendar ID lookup and Gmail uncertainty warning. Permit an explicit Gmail retry even for Gmail alone. After success continue with any later pending steps. Never replay completed actions.
- [x] With fake Google clients, assert exact call order for Gmail alone, Calendar alone and both orders together. Test an edit after queuing, a restart after the first success, a failed second action, an uncertain send and a manual retry. Re-run the original consultation and polling tests.
- [x] Once migration tests pass, stop the worker, back up the demo database and apply 006 before testing the editor. Verify existing run IDs, step outcomes, retry times and polling cursors are intact. Use the updated worker from here on.

**Verified December 16, 2026** — All 175 tests passed on a disposable database, including all eight step combinations with fake clients. Polling preserved the original order for a queued response and used the edited order for the next response. Lint, type checking and the production build passed. Live composed workflows still need verification after the canvas is connected.

With the worker stopped and all workflows disabled, a private backup was saved and its table list checked. The first migration applied only 006. The second applied nothing. Both comparisons preserved all six workflows, six runs, nine step records and six polling records, including retry times and cursors. All nine backfilled positions matched the original order.

**Checkpoint** — A simple Form can send an email without a consultation question or Calendar setup. An old saved workflow still runs. Keep Sheets out of the picker until 05 passes.

### 04 · Connect the canvas to real workflows

**Files** — Use the shared canvas in `src/app/workflows/workflow-builder.tsx` in `src/app/workflows/new/page.tsx` and `src/app/workflows/[id]/page.tsx`. Adapt `src/app/workflows/actions.ts`, `builder-save.ts`, `src/lib/workflows.ts` and `tests/workflow-ui.test.ts`.

- [x] Start a new canvas with a Forms trigger. Replace sample outputs with questions from `loadBuilderForm`. Preserve drag-and-drop, undo and redo. Limit the picker and movement to valid steps.
- [x] Connect Save draft, Publish, Pause and Edit to the existing Server Actions. Save and enable together on publish so a failed validation cannot activate a workflow. Show the failing field and retain edits.
- [x] Replace the old fixed fields in `src/app/workflows/workflow-builder.tsx` and its sample preview with the connected canvas. Update UI tests to exercise the real creation and edit routes. Maintain one editor.
- [x] Reopen a draft after refresh, reorder its actions, publish and verify the stored order. Test removal of a mapped question, invalid dates and incomplete fields. Verify a submission made while paused is ignored after re-enabling.
- [x] Allow confirmed deletion of disabled drafts with no run history. For workflows with runs, offer Pause and preserve history because the current database cascades deletes. Enforce the same restriction on the server.

**Verified December 17, 2026** — All 179 automated tests passed on a disposable database. Tests covered stale mappings, incompatible date questions, incomplete fields, publish rollback, edits after pause, ignoring paused responses, and deletion safeguards. Lint, type checking and the production build passed.

In the production build on a second disposable database, the editor loaded six questions from the controlled Google Form. A new Gmail draft reopened and showed a required recipient error on publication. A copy of the original consultation workflow supported Move up, undo, redo, save, refresh, publish and pause. The stored order began with Filter → Gmail and the editor showed Calendar last. Both workflows were disabled before cleanup. The worker stayed off. Live composed sends and events remain for rehearsal. Check pointer dragging alongside pan and zoom in 04B.

### 04B · Pan and zoom the workflow canvas

**Depends on 04.** Keep the vertical workflow and its execution order. Panning and zooming only change the view. Keep the position and zoom local to the editor, outside saved workflow data and undo history.

**Files** — Use the canvas component connected in 04, now `src/app/workflows/workflow-builder.tsx`. Update `package.json` and `package-lock.json` only if adding a library.

- [x] Try `react-zoom-pan-pinch` on the workflow area first. Check that it works with the installed React version and existing step dragging before adopting it. Keep the toolbar, side panels, dialogs and zoom controls fixed.
- [x] Drag empty canvas space to pan. Show a grab cursor on the background and a grabbing cursor during a drag. Keep step dragging for reordering. Clicking a step still opens its settings.
- [x] Support two-finger trackpad panning, pinch-to-zoom and mouse-wheel zoom over the canvas. Zoom smoothly around the pointer and move and scale the dotted grid with the steps. Keep normal scrolling in panels and dialogs.
- [x] If the presentation browser treats wheel scrolling and trackpad panning alike, offer an explicit wheel setting for Pan or Zoom. Avoid guessing which device the user has.
- [x] Add floating, keyboard-accessible zoom out and zoom in buttons with a live percentage. **Fit** centers the entire workflow inside the visible canvas with padding, accounting for open panels. **Reset** returns to 100% with the trigger centered near the top.
- [ ] On the presentation laptop, test a short workflow and the longest supported workflow with a mouse and trackpad. Pan and zoom, open the settings panel, fit, reset and edit a field. Confirm the controls remain reachable and the browser page stays at its original zoom.
- [x] Reorder actions while zoomed out and zoomed in. Pan, then press Undo once. It should undo the reorder. Save, reopen and check that only intentional workflow edits persisted.

**Browser verification on December 17, 2026** — Tested the two-step and four-step workflows on a disposable database with the worker off. The canvas uses `react-zoom-pan-pinch` 4.4.0. Choose **Wheel → Trackpad** for two-finger scrolling or **Wheel → Mouse** for pointer-centered wheel zoom. Mouse is the default. The browser check reached 25% and 200%. Scrolling the settings panel left the canvas in place.

Fit framed the four-step workflow at 77% with Calendar settings open. Dragging Gmail ahead of Calendar worked at 77% and 127%. After panning, one Undo restored the previous order and preserved the view. Saving and reloading retained the edited order at the default 100% view. The stored configuration contained only `version` and `steps`. Keyboard Reset preserved the edited Gmail subject and selection on the short workflow.

**Rehearsal check** — The owner confirmed physical trackpad pan, pinch zoom, Fit and Reset on the blank production canvas on December 17. The longest workflow with both physical devices remains a separate check.

**Checkpoint** — The owner can fit the entire workflow on screen, zoom into an action, edit it and return to the overview without losing the selection or moving a step by accident.

### 05 · Append a Google Sheets row

**Files** — Create `src/lib/google/sheets.ts` and `tests/sheets.test.ts`. Extend the auth scopes, configuration, canvas and worker from 02–04. Cover restart behavior in `tests/execute-runs.test.ts`.

- [x] Enable the Sheets API for the owner project, request [Sheets write access](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append) and renew the worker grant. Recheck Forms access.
- [x] Add `appendRow(spreadsheetId: string, tab: string, values: string[])` using the existing Google client. Use [RAW values](https://developers.google.com/workspace/sheets/api/reference/rest/v4/ValueInputOption) so answers stay literal. Save the updated range on success.
- [x] Test a tab with spaces, a value beginning with `=`, a permission rejection and a timeout. Disable automatic client retries. An interrupted or unconfirmed append stops as uncertain and directs the owner to check the sheet. Never append again automatically.
- [x] Verify Forms → Sheets and Forms → Sheets → Gmail with controlled data. Confirm column order, one row per response and no extra row after a restart.

**Verification on December 17** — Confirmed all five permissions on the renewed worker grant and read Form metadata and responses. On a disposable database, supplied two synthetic responses to the poller and used live Sheets and Gmail clients. Forms → Sheets and Forms → Sheets → Gmail each appended one row to a private test sheet. Read both rows back in the configured order, including a literal `=2+2` value. Confirmed one personalized message in the owner's inbox. Polling each response again and running recovery in a new process produced no duplicate rows. No new response was submitted to the owner's Form.

The browser check inserted Sheets between Gmail and Calendar, added and reordered columns, then saved and reloaded the draft. The automated suite passed all 187 tests on a separate database, including rejection, interrupted writes and restart with a missing sender. No new migration or dependency was required.

### 06 · Show real workflows and runs

**Files** — `src/app/home/page.tsx`, `src/app/runs/page.tsx`, `src/app/runs/run-list.tsx`, `src/app/runs/[id]/page.tsx`, `src/lib/workflows.ts`, `src/lib/runs.ts`, `src/worker/poll-forms.ts` and `tests/run-detail-ui.test.ts`.

- [x] Replace sample data with workflow names, selected apps, enabled status, last run and recent activity. Count active workflows, paused or draft workflows and runs needing review from the database. Link each item to its editor or run.
- [x] Show the last successful Forms check. Persist a safe polling error in the existing `last_error` column and clear it on success. Explain the roughly one-minute polling interval and provide a refresh action.
- [x] Render steps in saved order. Remove messages that assume Calendar always precedes Gmail. Test empty, unavailable, queued, filtered, successful, failed, partial and uncertain states. Verify the UI never offers a full replay.

**Verification on December 17** — The production build ran against a disposable database with no worker connected. Created a new draft, reopened and renamed an existing draft, published it, paused it, and verified the workflow links and counts after refresh. Opened a seeded Sheets result from recent activity and run history and checked its updated range. No Google actions ran during this check.

All 192 tests passed on a separate database. Coverage includes empty and unavailable pages, legacy responses, activity ordering within a single poll, review counts across the full history, polling failure and recovery, and Gmail retry restrictions. A separate read-only review identified the same-poll ordering issue and approved the fix. No migration or new dependency was needed.

### 07 · Add Google sign-in for the owner

**Files** — `src/app/auth-screen.tsx`, `src/app/login/page.tsx`, `src/app/signup/page.tsx`, `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, protected pages, both workflow and run Server Actions, `.env.example`, package files and `tests/auth.test.ts`.

- [x] Use the [Auth.js Google provider](https://authjs.dev/getting-started/providers/google) with library-managed cookie sessions. Confirm compatibility with the installed Next.js version. Configure the local web callback separately from the worker's existing authorization script.
- [x] Allow only the configured owner's [Google account ID](https://developers.google.com/identity/openid-connect/openid-connect) (`sub`). Deny access if the setting is missing. Keep the worker token out of the browser and session.
- [x] Replace the password form with Continue with Google and provide sign-out. Redirect signup to login. Check the owner session on every private page and inside every Server Action, including metadata loading, publishing, deleting and retrying.
- [x] Verify a session survives refresh. Test missing, wrong-account and signed-out sessions against direct page URLs and actions. Confirm denied requests perform no database writes or Google calls.

**Local setup** — Create a Google Web application client with `http://localhost:3000/api/auth/callback/google` as the redirect URI. Store the web client in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in the ignored `.env.local`. Set `AUTH_URL=http://localhost:3000` and a random `AUTH_SECRET`. Set `AUTH_OWNER_SUB` to the verified Google subject for the owner. Leave the worker's `GOOGLE_*` settings and token file unchanged. Use the localhost URL consistently during the demo.

**Verification on December 17** — Installed Auth.js `5.0.0-beta.32` with Next.js 16.5.2. Two npm overrides keep the worker on Nodemailer 10.1.0 because Auth.js declares an older optional peer for email login. Only Google login is enabled. Verified the separate web client and saved the owner ID locally after checking the signed Google ID token against the configured sender account. The clean-install dry run, build, type check, lint, formatting and 196 automated tests passed. Production HTTP checks with temporary test credentials verified the Google redirect, identity-only scopes, signed-out and non-owner redirects, repeat owner requests and session cookie expiry on sign-out. The owner signed in through Google and confirmed the dashboard stayed open after refresh and sign-out returned to the login page. Confirmed the existing worker grant still has all five scopes and can read Form metadata.

### 08 · Make every visible promise accurate

**Files** — Authentication, marketing pages, dashboard, workflow editor, run pages, Google authorization helper and related tests. Removed the demo modal. The existing preview redirect needed no changes.

- [x] Route every build button to the real editor through sign-in. Redirect old MVP and preview URLs to the dashboard and editor. Use Calira titles and consistent navigation through run details.
- [x] Replace unsupported app examples with verified workflows. Hide unfinished templates, video, test-run controls and unsaved notes. Show the real owner connection status and reconnection guidance on failure.
- [ ] Walk every visible link and button on the presentation laptop. Check loading, empty and error states, long question titles and the canvas at presentation zoom.

**Verification on December 17** — All 198 tests passed on a disposable database. Formatting, lint, type checking and the production build passed. The browser check covered header and footer section links, all three example selectors, all FAQ answers and the build link to sign-in with the editor destination preserved. A local production build with a test owner and disposable data covered dashboard navigation, missing Google permissions, run details, the link back to a workflow, empty editor validation, sidebar controls, zoom, fit, reset, adding and moving steps, undo and redo. An isolated editor with synthetic form metadata wrapped a 321-character question at 1280×720 and 1436×745. The filter selector exposed the full title.

Checked all five live Google permissions across the four apps. The email shown is the configured Gmail sender. The permission check does not verify the token holder’s identity or access to individual files. The read-only review caught and resolved the sender label ambiguity. The worker lock test now limits its query to the current test database after an intermittent failure during verification.

**Follow-up** — Task 09 verified the sign-in return path and live writes. Check remaining controls at presentation zoom Friday. The Task 08 browser checks used synthetic data for private pages. Live writes are recorded under Task 09.

### 09 · Verify Thursday night and rehearse Friday

- [x] Run `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build`. Recheck migration tests and verify the demo database is current.
- [x] Before rehearsal, start PostgreSQL, the built app with `npm run start` and one `npm run worker` process against the same demo database. Verify Google login, the worker grant and a recent successful poll.
- [ ] At presentation resolution, fit the workflow, zoom in to explain a mapping, pan to the next action and reset the view before publishing. Verify the published order matches the canvas.
- [x] Use distinct Forms or pause unrelated workflows. Build lead capture live, show a saved appointment workflow and edit the priority filter. Submit fresh responses after publishing. Inspect run details and verify the actual inbox, sheet and calendar. Keep the terminal out of the presentation.
- [x] Restart the worker and confirm no duplicate effects. Use mocked failures for recovery tests. Keep a previously verified run available if the network fails during the presentation.
- [x] Record the actual commands, dates, results and omissions below. Update [product](../product.md), [architecture](../architecture.md) and [decisions](../decisions.md) to reflect shipped behavior. Obtain a separate read-only critic review, resolve findings and stop for owner review.

#### 09A · Thursday release checks

On December 17, 2026, `npm run format:check`, `npm run lint`, `npx tsc --noEmit` and `npm run build` passed on revision `bee1db7`. On a disposable local database, `npm run db:migrate` applied 001 through 006 and `npm test` passed all 198 tests, including four migration tests. The disposable database was removed. Point both `DATABASE_URL` and `TEST_DATABASE_URL` at a disposable database when repeating the suite.

A read-only check of `schema_migration` on the demo database confirmed 001 through 006. The baseline was seven workflows, none active, and seven runs. The application queries returned all seven workflows and seven run summaries. Three queued records were historical detections without action snapshots. Leave the existing workflows paused.

#### 09B · Local startup

1. From the project folder, confirm PostgreSQL is accepting connections. Keep the same ignored `.env.local` for both processes. Use the saved owner web client for login and the separate Google grant for workflows.
2. Close the development server with Control+C after saving changes. Run `npm run build` if the code has changed. Run `npm run start -- --hostname 127.0.0.1` in one terminal. Open [Calira](http://localhost:3000) using localhost for the registered callback.
3. Check for an existing worker. After any code or credential changes, let the current cycle finish and stop the old worker with Control+C. The worker does not reload changes automatically. Run `npm run worker` in a second terminal once the old process has stopped. Leave both terminals running in the background. The worker waits 60 seconds between cycles.
4. Sign in, open **Manage connections** and check all four permissions. A successful poll also needs an active workflow and access to its specific Form. Check its last poll on the dashboard before submitting.
5. To stop, pause the rehearsal workflow after its last run finishes. Use Control+C in each terminal. To resume development, run `npm run dev` after the production server exits.

**December 17 result** — Switched from the development server to the production build on port 3000. PostgreSQL was already running. Initially kept the existing single worker. Restarted it in 09D to load the current Sheets code. The owner signed in and Manage connections showed all four apps authorized. The worker had all five required scopes. It successfully checked the workflow newly published from the browser in the same database.

#### 09C · Login and canvas

The owner confirmed that starting a workflow while signed out opened the editor after Google login. Physical trackpad panning, pinch zoom, Fit and Reset worked. The earlier access tests passed again, including denied non-owner requests. In the production editor, loaded six questions, saved the lead draft, reopened it from the dashboard and added Gmail. Moved Gmail above Sheets and back, used Fit, zoom and Reset, then published. The database showed Sheets before Gmail. In a separate unsaved layout check, all five cards fit at 67% with the settings panel open. Edited a field, zoomed in, reset and reloaded without saving those layout test steps. The original three steps remained.

#### 09D · Lead capture

Built Forms → Sheets → Gmail in the editor on December 17. The first submission failed input validation before any action ran. The old worker had started at 12:19 PM, before Sheets support. The current mapper accepted the saved snapshot. Verified that no row or message existed, then restarted the worker and submitted a fresh response. Retained the original failed run for diagnosis.

The new run showed one attempt per action. Read back the submitted name, request type and notes in order at `Leads!A2:C2` in the private rehearsal sheet and verified the personalized message in the configured inbox. Paused the workflow. Use this successful run as the fallback.

#### 09E · Appointment booking

Saved and reopened Forms → Filter → Calendar → Gmail. Fit and zoomed with the Calendar mapping panel open at 1440×698, checked Date and Time of day, then reset and published. A new Consultation response created one guest-free event on the primary calendar for December 21 from 10 to 11 AM Pacific. The acknowledgment arrived in the inbox. The second response had a different request type. The run detail showed both actions skipped with zero attempts. Paused the workflow.

#### 09F · Priority notification

The six-question Form has no dedicated priority field. Used Paragraph Notes for the priority value. With the rule set to `High`, one High answer sent a personalized email to the configured inbox. A Normal answer skipped Gmail with zero attempts. After the restart check, changed the rule to `Urgent`, published again and submitted High. The saved run used the new rule and skipped Gmail with zero attempts. Restored `High` and saved the workflow paused.

#### 09G · Restart and recovery

Restarted the single worker with Priority notification active and the other workflows paused. Its successful poll time advanced. Before and after the restart there were six distinct submissions and six runs across the three rehearsal workflows. Attempt counts were unchanged. Read-back confirmed one Sheets row, one Calendar event without guests and three personalized inbox messages. The automated suite covered uncertain sends, interrupted appends, Calendar reconciliation and restarting after confirmed steps. No failures were injected into live services.

#### 09H · Friday presentation guide

On Thursday, seven synthetic submissions produced three successful runs, three filtered runs and the initial failed lead run. All three rehearsal workflows are paused. The original seven workflows were left alone. The tests used fixed recipients in the owner inbox. The Form also requires a date and time for lead and priority submissions even though only the appointment workflow uses those answers.

**Friday check** — Repeat the presentation at the intended browser zoom with both physical devices. Pan between actions on a populated canvas, check Fit and Reset with the side panel open, and review the remaining controls before publishing. Thursday’s physical gesture check used a blank canvas. The longer canvas checks used browser controls. Friday’s audience-facing walkthrough is still pending.

- **Before presenting**, open the dashboard, the response form, the Leads tab and a Gmail search restricted to rehearsal subjects. Keep the successful Lead capture run showing `Leads!A2:C2` open in a separate tab. Hide the terminal and personal notifications.
- **Start with the problem.** “Someone fills out a form. I want to record their request and send a personal reply without copying the same details twice.”
- **Build lead capture.** Load the form questions. Map the name, request type and notes into three columns on the `Leads` tab. Fill in the notes field since it is mapped. Set Gmail to the controlled demo inbox and insert the name in the message. Fit the canvas and point out the order before publishing.
- **Submit once.** While waiting for the next poll, show the saved appointment workflow. Explain how a filter skips both actions, then show where to change the priority rule. Keep other workflows on the same form paused.
- **Show the result.** Refresh the dashboard and open the run. Compare the recorded steps with the new sheet row and inbox message. Pause the workflow when finished.
- **If the network fails**, show the saved run already open and explain that it came from rehearsal. If the result is uncertain, inspect the destination before doing anything that could repeat the action.

**Likely questions**

- **Why does it take a minute?** The worker checks for new submissions on a timer. Polling kept the local setup simple.
- **Can a submission run twice?** A unique workflow and response pair prevents duplicate runs. A crash during an external write can still leave its outcome unknown. Calira records that uncertainty and avoids blindly repeating the write.
- **What if I change a workflow?** Each run keeps the instructions it received when the submission was recorded. Later edits apply to new submissions.
- **What are the limits?** One owner, one Forms trigger, an optional equality filter and up to three different Google actions. Calendar creates an event without checking whether the time is free.

**How to explain it during the demo**

> When I publish, Calira saves the steps in the order I chose. A background worker checks Google Forms about once a minute, even if I close the browser. Each submission gets a run with a copy of those steps. The worker records each result, so I can see where it stopped and which actions already succeeded.

### 10 · Optional Render deployment after the demo

**Deferred.** Friday's demo runs locally and is complete at 09. Skip this task if time or budget is tight. Start only after the demo and a separate owner decision to host online.

- [ ] Review [Render pricing](https://render.com/pricing), resource sizes and ongoing cost with the owner before creating paid services. Confirm acceptance of a publicly reachable login page with owner-only workspace access. Keep the private AWS plan as an alternative.
- [ ] Deploy the same revision as a [Next.js web service](https://render.com/docs/deploy-nextjs-app) and one [background worker](https://render.com/docs/background-workers) in the same region as a fresh managed PostgreSQL database. Use the project's Node version. Verify `tsx` is installed for migrations and worker startup. Keep the worker stopped until setup is complete.
- [ ] Set the internal database URL and required secrets on the relevant services. Use a [secret file](https://render.com/docs/configure-environment-variables) for the worker's Google grant, accessible to both processes through `GOOGLE_TOKEN_FILE`. Configure the hosted Google login callback and web session secret separately. Keep local data and credentials out of the repository.
- [ ] Run `npm run db:migrate` once against the hosted database. Build and start the web app with `npm run build` and `npm run start`. Verify HTTPS, owner sign-in, sign-out and denial of private pages and Server Actions for anonymous and other accounts.
- [ ] Pause any local workflow watching the same Form before starting `npm run worker` online. Publish a controlled test workflow, submit one response, restart the worker and verify one run and one external result. If reverting to local execution, stop the hosted worker first.
- [ ] Record the measured service usage, monthly cost estimate, backup and restore procedure, Google reauthorization steps and how to shut down paid resources. Keep this evidence separate from the demo checks.

## Deadline and review gate

**Wednesday night** — Aim to finish 01–03. **Thursday morning** — Connect the canvas, verify pan and zoom in 04B, then try Sheets. **Thursday afternoon** — Finish the dashboard, sign-in and visible copy. **Thursday evening** — Freeze features and verify. **Friday morning** — Rehearse on the presentation laptop.

If Sheets threatens rehearsal time, remove it from the picker and marketing, and demonstrate Forms → Gmail, Forms → Calendar and the filtered appointment workflow. Record the reduced scope. Protect the time for login, actual execution, failure visibility and duplicate checks. If those checks fail, report the blocker before calling the demo ready.

The operability plan proposes `006_worker_status`. If this release ships `006_ordered_steps`, give worker health the next free migration number when revisiting that plan. The AWS plan remains deferred and still depends on operability review.

| Evidence                                                          | Result                                                                                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Database recovery and migration checks                            | Passed locally on 2026-12-16. Four migration tests passed.                                  |
| Automated tests, typecheck, formatting, lint and build            | Passed December 17. All 198 tests passed.                                                   |
| Live Google operations and filtered submission                    | All three composed workflows passed December 17.                                            |
| Canvas gestures, controls and reordering at different zoom levels | Browser and owner trackpad checks passed on December 17.                                    |
| Login, access denial, editing and restart rehearsal               | Passed December 17.                                                                         |
| Deferred items, critic findings and owner review                  | Critic approved the answer storage correction. Owner review and Friday walkthrough pending. |
