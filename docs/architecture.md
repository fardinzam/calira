# Calira — Technical Architecture

## Status and authority

This document covers the single-owner demo. The [original MVP](product.md#original-mvp-scope) used a fixed consultation sequence. The current canvas saves ordered steps. See [product direction](product.md) for scope and the [decision log](decisions.md) for the reasons behind changes.

## Chosen stack

| Part                 | Choice                                          | Reason                                                                                                                        |
| -------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Language             | TypeScript                                      | One language across UI, API, and worker; matches the existing project preference.                                             |
| Web app              | Next.js with React                              | Supports the small landing page, builder, run views, and server endpoints in one app.                                         |
| Styling              | Tailwind CSS                                    | Standard utilities are sufficient for the deliberately plain interface.                                                       |
| Background execution | One Node.js worker process in the same codebase | Forms polling and workflow runs must continue without a browser tab or web request and recover after an app restart.          |
| Durable storage      | PostgreSQL                                      | Persists workflows, poll progress, runs, and step outcomes; unique constraints and transactions support duplicate prevention. |
| Database access      | `pg`                                            | A direct PostgreSQL client is sufficient for the small number of MVP queries; no ORM is needed yet.                           |
| Google access        | Official Google APIs through `googleapis`       | Uses a maintained Node client for OAuth token refresh and four Google APIs.                                                   |

The web app and worker are two processes sharing one database and the small set of workflow and Google action code they need. There is no separate message broker, distributed scheduler, general node graph engine, or service layer in the MVP. The worker can claim pending runs from PostgreSQL. Its exact hosting and process supervision are **Open** until deployment is planned.

## Component boundaries

| Component                   | Responsibility                                                                                                   | Does not do                                                  |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Web UI and server endpoints | Validate and save workflow configuration; display workflows and runs; accept explicit Gmail retry requests.      | Poll Forms or execute long-running actions inside a request. |
| Forms poller (worker)       | Check enabled Forms, persist unseen responses as runs, and advance poll progress safely.                         | Run actions while fetching pages.                            |
| Run executor (worker)       | Claim a run, check its filter, validate inputs, execute actions in saved order and record each result.           | Interpret arbitrary graphs or expressions.                   |
| Google API code             | Read Forms, append Sheets rows, insert or retrieve Calendar events and send Gmail messages. Classify API errors. | Decide workflow state or silently retry side effects.        |
| PostgreSQL                  | Hold configuration, response identity, execution progress, and result IDs.                                       | Store Gmail inbox contents or become a general event store.  |

Keep these as straightforward modules in one codebase. A boundary is useful only where it separates a concrete responsibility or makes an external API testable.

## Data model

These are logical records, not a commitment to a particular ORM or exact SQL column names.

| Record            | Required data and constraints                                                                                                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workflow`        | ID, name, Form ID, enabled flag, activation time and JSON configuration. Version 2 stores an ordered list with at most one step per operation.                                                                                         |
| `form_poll_state` | Workflow ID, last fully persisted response timestamp, last successful check time, and optional last error. One row per workflow.                                                                                                       |
| `run`             | ID, workflow ID, Form response ID, submission timestamp, all submitted answers, configuration snapshot, run state, timestamps, and error summary. Unique `(workflow_id, response_id)` prevents a second run for the same submission.   |
| `step_run`        | Run ID, position, step name (`filter`, `sheets`, `calendar`, `gmail`), state, attempt count, start/end times, safe error details, and the resulting Sheets range, Calendar event ID or Gmail message ID. Unique `(run_id, step_name)`. |

The run keeps the source Form ID and a configuration snapshot so changing a workflow cannot change an in-progress run or its retry. Milestone 01 runs without a snapshot remain detection history. On the Milestone 02 migration, disable enabled legacy workflows that lack complete configuration; they can be re-enabled after setup is complete. PostgreSQL stores the full Forms answer payload in `run.answers_json`, including unmapped answers. Run summaries and dashboard activity omit those answers. Use synthetic submissions for demonstrations. Google access and refresh tokens are secrets, not workflow configuration; for the single-owner MVP they are provided to the server/worker through a local or deployment secret store, never committed to Git or sent to the browser. The token-at-rest mechanism for later multi-user accounts is **Open**.

## Run states and step states

| Run state          | Meaning                                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `queued`           | Response is recorded; execution has not started.                                                                                                                                                              |
| `running`          | Worker has claimed the run and is evaluating or calling an action.                                                                                                                                            |
| `filtered_out`     | The filter did not match. All actions are skipped. Terminal.                                                                                                                                                  |
| `succeeded`        | Every configured action succeeded. Terminal. This does not prove email delivery.                                                                                                                              |
| `failed`           | Run stopped before a confirmed successful external action, including invalid data or authorization failure. If a Calendar insert cannot be reconciled, show that its outcome is uncertain and require review. |
| `partially_failed` | An action succeeded before a later step stopped. Earlier results remain in place.                                                                                                                             |

Step states are `pending`, `running`, `succeeded`, `skipped`, `failed`, and `uncertain`. `uncertain` means an external action may have happened but its result could not be confirmed. The UI must show this and warn before any manual repeat. A run with a successful Calendar step and an uncertain Gmail step is `partially_failed`.

## Workflow execution lifecycle

1. The owner publishes a valid workflow. Publishing starts a new polling window and skips submissions made while the workflow was paused.
2. The poller fetches responses submitted since its durable baseline. It persists each unseen response as a `queued` run. Repeated responses are ignored by the unique `(workflow_id, response_id)` constraint. It advances the poll timestamp only after all fetched pages and their run records are persisted.
3. The worker claims a queued run and records step positions. If the optional first filter fails to match, it skips all actions.
4. Before the first write, it validates mapped answers for every selected action. It then executes the actions in the saved order and records each result.
5. A successful final action completes the run. A failure stops later steps. A permitted Gmail retry uses the original snapshot and continues to any pending actions once Gmail succeeds.

The worker must reclaim work left `running` by a process crash. Before repeating any external action, it reconciles the saved step state with the rules below. Database transactions cannot make a Google API call and a database write atomic; the design does not claim exactly-once external delivery.

## Forms polling and duplicate handling

Use `forms.responses.list` with a timestamp filter and follow every `nextPageToken`. Store a durable high-water timestamp. Query inclusively at the boundary (`timestamp >= ...`) and rely on the unique response ID to handle equal timestamps, overlapping checks, and a crash before the cursor advances. The Forms response includes `responseId`, `createTime`, `lastSubmittedTime`, and answers keyed by question ID. Treat only a response's first submission as a new trigger; later edits do not create another run. If an unseen old response is edited after a re-enable, compare its `createTime` with the current enable baseline before creating a run. [Forms list API](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms.responses/list); [Form response fields](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms.responses).

Only one poll of a given workflow may advance its cursor at a time. A database claim/lock is enough for the MVP. A failed page fetch must leave the cursor unchanged; the next poll can safely repeat because run insertion is idempotent. Disabling stops new polling and run creation. The executor will not claim queued runs while their workflow is disabled; a run already in progress finishes. Re-enabling may resume eligible queued runs, but submissions made while disabled are not backfilled.

## Sheets action

Append one row to the specified spreadsheet and tab using raw values in the saved column order. Store the returned range. A timeout or unconfirmed write stops for review because another append could duplicate the row. Check the destination before taking further action.

## Calendar action

Create one event on the configured Calendar with a title identifying the request, the mapped notes, and explicit start/end date-times in the provider's time zone. The reference Form has short-answer name and email questions, a multiple-choice request type, a Date question with year, a Time question, and an optional paragraph-answer notes question. The selected date and time answers are `YYYY-MM-DD` and `HH:mm`, interpreted in the provider's `America/Los_Angeles` time zone; the event lasts 60 minutes. Reject nonexistent or ambiguous local times before any Google action. Do not add the requester as a Calendar attendee: the Gmail action sends the acknowledgement, and duplicate Calendar invitation mail would be confusing. Do not check availability or claim the booking is confirmed.

Use a stable Calendar event ID derived from the run ID and valid for Google's event-ID format. Save it before the insert call. If the worker loses the insert response, look up that ID before attempting another insert. A found event completes the Calendar step; a definite failed insert can be retried. If the result cannot be reconciled, stop for review instead of creating a second event. Google permits client-supplied event IDs but notes that collision detection is not guaranteed, so this is duplicate protection rather than an absolute exactly-once guarantee. [Calendar events.insert](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).

## Gmail action

Send only a plain-text message from the authorized account's primary address. The workflow provides recipient, subject, and body. Validate the recipient and reject CR/LF in rendered header values. For the reference workflow, use Nodemailer MailComposer only to build UTF-8 plain-text MIME, then base64url-encode it for `users.messages.send`; no SMTP transport or MIME parser is needed. The single-owner primary sender address comes from local server configuration and is checked at the test recipient. [Gmail sending guide](https://developers.google.com/workspace/gmail/api/guides/sending), [decision log](./decisions.md).

Record a successful API response and its message ID as `succeeded`. This means Gmail accepted the send request, not that the recipient received the message. Gmail does not provide a workflow idempotency key here. If a request times out, returns an ambiguous server error, or the worker crashes after making the call but before saving its response, mark the step `uncertain` and do not resend automatically. Show the duplicate-email risk before manual retry.

## Google authorization

Auth.js signs in the workspace owner with a Google web client. Private pages and server actions require the configured Google subject. An encrypted session cookie keeps the login separate from the workflow grant.

The worker and server-side form reader use the same locally stored refresh token. The five permissions cover Forms structure and responses, owned Calendar events, Gmail sending and Sheets access. Manage connections checks the grant and displays the configured sender. File access is checked when an operation runs. Signing out ends the browser session while the worker keeps running.

## Retry policy

- For Calendar and Gmail, retry only definitely rejected rate-limit responses, at most three total action attempts with 1-minute and 5-minute delays. Persist the next attempt time rather than sleeping inside a web request. The [Milestone 04 plan](plans/04-milestone.md) defines the recovery transitions.
- Do not automatically retry validation errors, missing permissions, or revoked authorization. Show the error and required correction.
- For Calendar, reconcile by stable event ID after ambiguous outcomes before any retry.
- For Gmail, do not automatically retry an ambiguous send. A manual retry requires a warning. A definite rejected send may be retried without repeating Calendar.
- Persist step attempts and safe error details. Never include OAuth tokens or full API responses in user-visible logs.

## Open decisions

- The worker waits 60 seconds after each cycle. Hosting and process supervision remain **Open**.
- **Decided for the reference flow:** Six Form questions: short-answer name/email, multiple-choice request type, Date with year, Time, and optional paragraph notes. Their separate date/time answers are `YYYY-MM-DD` and `HH:mm`, in `America/Los_Angeles`, with a 60-minute event. The exact question IDs come from the new owner-controlled Form during setup.
- **Decided:** Disabling pauses queued work; already running work finishes. Milestone 01 runs without a configuration snapshot remain detection history and are not eligible for action execution.
- **Decided for Milestone 04:** Three total automatic action attempts with 1-minute and 5-minute delays; unresolved Calendar inserts stop for review, and uncertain Gmail sends require an explicit duplicate-risk acknowledgment before a manual Gmail-only retry. The [decision log](./decisions.md) records the reasons.
- **Open:** Multi-user token storage and public OAuth verification.

## Ordered workflow execution (demo release, 2026-12-16)

A workflow has an optional first filter, then one to three actions chosen from Sheets, Gmail and Calendar in any order. `SavedConfig` accepts the original consultation format and the version 2 step list. The worker translates legacy mappings when reading them and leaves stored snapshots intact.

Each response keeps the configuration captured during polling. Claiming a run creates one row per saved step. Migration 006 records the step position and preserves existing history. The worker checks the filter and validates all selected inputs before making external writes. It skips confirmed successes on restart and finishes the run with the final successful step.

A failed action counts as a partial failure only after an earlier external action succeeded. An interrupted Gmail send requires explicit acknowledgment of duplicate risk before retry. A successful manual retry continues with any remaining actions. Calendar recovery still checks the reserved event ID before another insert.
