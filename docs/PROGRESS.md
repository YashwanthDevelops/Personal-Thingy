# Delivery progress

**Phase 4 is implemented.** The laptop website now has morning-plan and evening-recap proposal flows. Gemini is disabled by default pending confirmation that its current terms allow this personal-use scenario; all manual planning stays available.

## Decisions finalized

- [x] One owner, one shared daily plan, and updates from two devices.
- [x] Laptop Today and Progress views with manual planning and optional Gemini assistance.
- [x] Laptop Board view with the embedded Excalidraw workspace and SQLite scene autosave.
- [x] A separate mobile Today interface for manual capture, editing, deletion, and partial completion.
- [x] Light and dark visual systems, selective Liquid Glass controls, and accessible interaction states.

## Implementation milestones

| Order | Milestone | Done when | Status |
| --- | --- | --- | --- |
| 1 | Website account and saved day | The owner can sign in and reopen the same private plan on the laptop. | Complete |
| 2 | Website manual planning | The owner can plan a day, log partial progress, and resume it on the laptop. | Complete |
| 3 | Website routines and Progress | A sample week verifies recurrence, partial outcomes, history, and streaks. | Complete |
| 4 | Website Gemini planning and recap | Reviewed proposals apply once and provider failures preserve manual planning. | Implemented; provider eligibility and live call pending |
| 5 | Website release | The deployed daily workflow passes the laptop completion check in the delivery plan. | Deployment prepared; awaiting account and cost approval |
| 6 | Mobile Today | After the website release, the installed companion supports manual task updates on the target phone. | Pending |
| 7 | Cross-device verification and v1 release | Both devices agree after concurrent changes, retries, and a full daily workflow. | Pending |

## Board implementation

- [x] Add a Board tab between Today and Progress and embed the full Excalidraw editor.
- [x] Autosave drawing elements, editor state, and embedded image files to an authenticated SQLite record.
- [x] Restore the saved board after a page reload and keep the canvas expanded beneath the navbar.
- [x] Build and smoke-check drawing, autosave, and restoration after reload.

## Acceptance checks

### Phase 1 verification

- [x] Build the website and pass TypeScript checks.
- [x] Sign in, add a task, reload, sign out, sign back in, and see the saved task in Chrome.
- [x] Reject signed-out reads and writes, including requests with a revoked session cookie.
- [x] Reopen the SQLite file and confirm the same dated plan and tasks. Retry a task submission and confirm it is saved once.
- [x] Confirm that the planning date changes at midnight in `Asia/Kolkata`.

### Phase 2 verification

- [x] Set a 90-minute budget, show a 10-minute overage, edit the task estimate, and accept the revised plan.
- [x] Save 1/2 on a counted task, reopen Today, and see the count, next-step note, and Up next marker.
- [x] Reorder using the keyboard, complete an optional task, and restore a deleted task with Undo.
- [x] Recover a failed save without retyping the task. Reject a stale progress edit and return the current plan.
- [x] Upgrade a Phase 1 database and preserve saved task IDs. Verify Chrome in light and dark modes and with reduced motion.

### Phase 3 verification

- [x] Generate one task per eligible routine per date, preserve an existing same-name task, and keep a deleted occurrence from reappearing.
- [x] Verify separate X and LinkedIn tasks, separate project tasks, optional research, and the completion-driven Instagram sequence.
- [x] Verify a sample week with missed and partial days, historical targets after a routine change, and streaks from saved goals.
- [x] Count one completed required task toward a streak when no daily goal is selected; preserve the stricter selected-goal rule.
- [x] Select a chart day to see task outcomes and move between seven-day windows.

### Phase 4 implementation

- [x] Add morning-note and evening-recap flows with structured, review-before-apply proposals.
- [x] Match existing task names and filter duplicate proposals.
- [x] Normalize “one today” to at least one completed and “one more” to one additional completion.
- [x] Store proposals briefly, reject stale task revisions, apply changes in one transaction, and record idempotent confirmations.
- [x] Keep notes in the editor when the provider is unavailable. Keep the Gemini API key server-side and manual planning independent of AI.
- [x] Default `GEMINI_ENABLED` to false. Current Google terms say Gemini API use is for professional or business development, not consumer use; whether this private planner qualifies is unresolved. Free-tier requests may be used to improve Google products.
- [ ] Configure and verify a real Gemini project, key, model availability, and project quota after confirming provider eligibility. No key or quota was available for this build.

The source compiled and the production website built successfully with `npm run build`. Live Gemini behavior has not been exercised.

### Phase 5 release preparation

- [x] Add a production Docker image, Docker secret exclusions, Render Blueprint, persistent SQLite mount, and Singapore region configuration.
- [x] Add a public health check and use Render’s HTTPS service URL for origin checks and secure session cookies.
- [x] Build production assets and smoke-check the production server: `/` returns 200, `/healthz` returns 200, and signed-out `/api/today` returns 401.
- [ ] Deploy the Blueprint, initialize the owner through Render’s paid Shell, and verify saved data after a redeploy.
- [ ] Exercise the complete daily workflow, preferences, focus states, and two simultaneous browser sessions on the deployed laptop site.

External release is waiting for Render account access and approval of the recurring price. The prepared service is estimated at $7/month compute plus $0.25/month for its 1 GB persistent disk, before tax; see [deployment details](DEPLOYMENT.md). Docker is not installed on this machine, so the container image itself has not been built locally.

### Website redesign

The approved desktop layout is implemented. Today switches from the note composer to the checklist and focus timer as tasks are added. Progress shows a 26-week activity calendar with selectable daily outcomes. Settings gives access to routines and shows Gemini availability. The [design specification](DESIGN.md) records the dotted canvas, color palette, and Liquid Glass components.

The production build passed. A local Chrome review covered manual entry, partial counts, the timer controls, keyboard date selection, routines, and a narrow layout in dark mode with reduced motion. Simulated Gemini responses covered loading, review, and draft recovery after an error.

The design audit fixes are implemented. Today gives task creation and completion more prominence, the editor discloses optional fields, and the timer controls stay in place across session states. Progress keeps the selected date visible and lets you browse one day at a time. Chrome verification covered the 320 px Today layout, timer completion, and simulated Gemini errors during analysis and review.

The follow-up polish adds the registry’s Glass Input and Glass Select and gives task and routine dialogs a fixed header and footer. Chrome verification covered dialog overflow, scrolling a populated routine list at 390 × 460 px, and notification label contrast with the OS theme set to dark.

The updated Today design uses floating navigation pills, a task completion meter, and a larger timer panel. The countdown sits inside a semicircle that fills as the session elapses. Today keeps one page scroll and animates saved task additions, deletions and undo.

### Remaining checks

- [ ] Reopening Today or mentioning a saved routine twice creates one task for that day.
- [ ] Reordering on the laptop preserves a partial completion just saved on the phone.
- [ ] A retried **+1** or confirmed recap applies once. Conflicting edits surface the latest value.
- [ ] “Solved one today” preserves an existing 1/2. “Solved one more” proposes 2/2.
- [ ] Verify deletion, undo, and recovery from failed or stale saves on the target phone.
- [ ] The last mobile row stays reachable above the add button.

Use the [delivery plan](PLAN.md) for phase scope and sequencing, [Architecture](ARCHITECTURE.md) for behavior, and [Design](DESIGN.md) for presentation. Mark work complete after its acceptance condition has been observed.
