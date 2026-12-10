# Architecture plan

## Product scope

Momentum serves one owner across two devices. The laptop website supports daily planning, a personal drawing board, optional Gemini assistance, and performance review. The phone companion is a mobile web app for reading and updating the same daily plan manually. Both devices use one private account and the laptop’s local SQLite database.

## Application boundaries

| Part | Responsibility |
| --- | --- |
| Laptop interface | React and TypeScript views for Today, Board, Progress, and Settings, including morning planning, plan review, evening recap, history, and a full Excalidraw canvas. |
| Phone interface | A separate Today layout in the same codebase. Supports add, edit, delete, check-off, and shared focus timer controls. |
| Shared planning logic | Validate targets and durations, expand recurring tasks, calculate capacity, and apply confirmed edits. Both interfaces use the same rules. |
| Application server | Authenticate the owner, authorize access to each record, persist changes, and call the optional AI provider. |
| Shared database | SQLite stores dated plans, tasks, the focus timer session, and the owner’s serialized Excalidraw scene, including embedded image data. Local use stores it in `data/planner.sqlite`. |
| AI adapter | Accept a planning or recap request and return a structured proposal. Keep provider credentials on the server. |

## Phase 1 implementation

- **React and Vite.** React renders sign-in and Today. Vite serves and rebuilds the website during development and proxies API requests to the Node server. The Express server serves the built frontend and API from one origin in production.
- **Owner authentication.** `npm run setup` creates a single owner with a generated password, salted scrypt hash, and planning time zone. Sign-in issues an HTTP-only session cookie. SQLite stores a hash of the session token so the server can expire it and revoke it on sign-out.
- **SQLite.** A unique constraint on owner and local date makes repeated visits reuse one plan. Task IDs are generated once per submission so a retried save preserves one task. The default time zone is `Asia/Kolkata`. Set `PLANNER_TIME_ZONE` in `.env` before creating the owner to use a different zone.
- **Local access.** The desktop site binds to `127.0.0.1:3000`. `npm run dev:mobile` starts a companion API on `127.0.0.1:3001` and a Vite mobile page on port `5174`, reachable from another device on the same local network. Vite proxies phone requests to the laptop API; the API and SQLite database are not directly exposed to the network.

## Phase 2 implementation

Today saves the time budget and acceptance state separately from tasks. The server validates each task operation. Editing a task or logging progress checks its revision, and reordering swaps only the positions of adjacent tasks in one transaction. A stale edit returns the current plan so the editor can show fresh saved values alongside the user’s draft.

An in-place SQLite migration preserves the Phase 1 database. It adds plan acceptance, optional tasks, and a deletion flag. Undo clears the deletion flag, preserving the original task ID, count, and notes.

## Board implementation

The Board tab embeds the complete `@excalidraw/excalidraw` React app, including its drawing tools, library, import, and export actions. Changes are serialized with Excalidraw’s supported JSON serializer and saved through the authenticated `/api/board` endpoints to one owner-keyed SQLite record. The saved scene restores on the next visit and includes image files embedded into the scene. Board writes are debounced, and the page exposes a save state in the editor toolbar. The local server binds to `127.0.0.1` by default, so the board remains on the laptop unless the user chooses another host configuration.

## Phase 3 implementation

- Daily and weekday routines generate tasks when Today opens. Each task keeps a stable routine ID and a snapshot of its title, target, estimate, and optional status. Reopening the same date reuses these records, including any occurrence deleted that day.
- The starter list can adopt an existing same-name task for the current day while preserving its values. Instagram uses the last completed step on an earlier date to decide whether to record or edit.
- The owner can select a required task as the daily goal. The plan stores its task ID and the target at selection. If no goal is selected, completing any one required task counts that date toward the streak. Once a goal is selected, that goal must be met. An unfinished today can still extend yesterday’s streak, and a missed prior date ends it. Optional work contributes to task totals.
- Time zone comes from the owner profile. History navigation reads saved plans for seven-date windows, and viewing history leaves daily records untouched.

## Records and invariants

| Record | Fields or behavior to preserve |
| --- | --- |
| Owner preferences | Account ID, planning time zone, usual availability, and AI preference. Both devices resolve “today” using this time zone. |
| Routine | Name, recurrence, target quantity, unit, estimated minutes, priority, and any sequence such as record → edit. |
| Daily plan | Owner, local date, available minutes, confirmed commitment for the day, and ordered tasks. Keep one plan per owner and date. |
| Daily task | Stable ID, optional source routine, title, ordering, duration, target, completed quantity, status, optional next-step note, and revision. Snapshot routine values when creating the task so later changes preserve history. |
| Focus timer | Owner-wide current session, task label, total and remaining duration, running deadline, and update revision. A reset clears the session. |

Opening Today twice or mentioning an existing routine in a morning note should produce one instance of that routine for the day. X and LinkedIn have separate completion records even when planned as one writing session. Open-source and personal project tasks also remain distinct. A counted task such as LeetCode can be partially complete. Optional research is excluded from the daily commitment by default.

## Daily workflow

1. **Open Today.** Load the dated plan, progress, and the laptop’s weekly snapshot. Use the last confirmed state on return visits.
2. **Plan.** Enter availability and tasks manually, or ask Gemini to interpret a note. Match proposed items to existing tasks and label optional work. Show total minutes and any overage before acceptance.
3. **Work.** Save check-offs, quantities, next steps, and reordering as small updates. Advancing Instagram from recording to editing depends on completing the current step.
4. **Review.** For an evening recap, show the proposed changes against current quantities. “Solved one today” means a daily total. “Solved one more” means an increment. Ask for clarification when the matching task or quantity is ambiguous; leave unmentioned work as recorded.
5. **Measure.** Derive stats from confirmed records. A streak counts consecutive local dates on which the saved daily commitment was met; when no commitment is selected, at least one required task must be complete. Show weekly consistency and partial outcomes alongside it. Optional tasks can contribute to output totals without affecting the streak.

## Cross-device consistency

- Load current server state on open and refresh it when a device returns to the foreground. The timer polls the server every second so a start, pause, resume, or reset on one device appears on the other. Countdown display derives from the saved deadline, so it stays aligned without sending a write every second.
- Send field-level changes. Reordering task IDs on the laptop must preserve quantities updated from the phone. Check the relevant revision before changing an already-edited field and offer the latest value for review when edits conflict.
- Apply each accepted AI proposal as one transaction. Give confirmations and manual increments a stable operation ID so retries cannot double progress. Reject stale proposals affecting tasks that changed on the other device and refresh the preview.
- Support undo for deletion. A failed save keeps the pending edit visible with a retry action. Only confirmed saves count toward stats.

## Gemini and privacy

Morning interpretation and evening recap each take one request in the proposed flow. An explicit replan adds another. Navigation, stats, check-offs, and manual edits use the ordinary application service. Validate the AI output, resolve task IDs within the authenticated owner’s plan, and let the owner confirm changes.


Phase 4 sends only the requested note and today’s task names, IDs, quantities, and estimates. The server keeps the API key private, validates structured model output, filters duplicate task names, stores a short-lived proposal, checks task revisions, and applies confirmed changes in a SQLite transaction. Confirmation receipts make retries idempotent. Gemini 3.1 Flash-Lite is the configured model candidate; its standard text input and output are currently listed as free, while free-tier data may be used to improve Google products. Project quotas vary and can change. Google’s current terms describe API use as professional or business development rather than consumer use, so this private productivity use case has not been established as eligible. Consequently `GEMINI_ENABLED=false` is the default; enable it only after confirming eligibility for your use. A Gemini key or confirmed project quota is not configured in this release, so live provider calls remain unverified. Manual planning remains available if AI is disabled, rate-limited, or returns an unusable proposal. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Project limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Service terms](https://ai.google.dev/gemini-api/terms)

See the [delivery checklist](PROGRESS.md) for the implementation order and cross-device acceptance scenarios.
