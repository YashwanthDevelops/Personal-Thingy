# Delivery progress

**Phase 3 is complete.** The laptop website supports routines, a daily goal, a seven-day snapshot, and browsable progress history.

## Decisions finalized

- [x] One owner, one shared daily plan, and updates from two devices.
- [x] Laptop Today and Progress views with manual planning and optional Gemini assistance.
- [x] A separate mobile Today interface for manual capture, editing, deletion, and partial completion.
- [x] Light and dark visual systems, selective Liquid Glass controls, and accessible interaction states.

## Implementation milestones

| Order | Milestone | Done when | Status |
| --- | --- | --- | --- |
| 1 | Website account and saved day | The owner can sign in and reopen the same private plan on the laptop. | Complete |
| 2 | Website manual planning | The owner can plan a day, log partial progress, and resume it on the laptop. | Complete |
| 3 | Website routines and Progress | A sample week verifies recurrence, partial outcomes, history, and streaks. | Complete |
| 4 | Website Gemini planning and recap | Reviewed proposals apply once and provider failures preserve manual planning. | Pending |
| 5 | Website release | The deployed daily workflow passes the laptop completion check in the delivery plan. | Pending |
| 6 | Mobile Today | After the website release, the installed companion supports manual task updates on the target phone. | Pending |
| 7 | Cross-device verification and v1 release | Both devices agree after concurrent changes, retries, and a full daily workflow. | Pending |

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
- [x] Select a chart day to see task outcomes and move between seven-day windows.

### Remaining checks

- [ ] Reopening Today or mentioning a saved routine twice creates one task for that day.
- [ ] Reordering on the laptop preserves a partial completion just saved on the phone.
- [ ] A retried **+1** or confirmed recap applies once. Conflicting edits surface the latest value.
- [ ] “Solved one today” preserves an existing 1/2. “Solved one more” proposes 2/2.
- [ ] Verify deletion, undo, and recovery from failed or stale saves on the target phone.
- [ ] The last mobile row stays reachable above the add button.

Use the [delivery plan](PLAN.md) for phase scope and sequencing, [Architecture](ARCHITECTURE.md) for behavior, and [Design](DESIGN.md) for presentation. Mark work complete after its acceptance condition has been observed.
