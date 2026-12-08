# Delivery progress

**Current stage:** Planning complete. Implementation has not started.

## Decisions finalized

- [x] One owner, one shared daily plan, and updates from two devices.
- [x] Laptop Today and Progress views with manual planning and optional Gemini assistance.
- [x] A separate mobile Today interface for manual capture, editing, deletion, and partial completion.
- [x] Light and dark visual systems, selective Liquid Glass controls, and accessible interaction states.

## Implementation milestones

| Order | Milestone | Done when | Status |
| --- | --- | --- | --- |
| 1 | Website account and saved day | The owner can sign in and reopen the same private plan on the laptop. | Pending |
| 2 | Website manual planning | The owner can plan a day, log partial progress, and resume it on the laptop. | Pending |
| 3 | Website routines and Progress | A sample week verifies recurrence, partial outcomes, history, and streaks. | Pending |
| 4 | Website Gemini planning and recap | Reviewed proposals apply once and provider failures preserve manual planning. | Pending |
| 5 | Website release | The deployed daily workflow passes the laptop completion check in the delivery plan. | Pending |
| 6 | Mobile Today | After the website release, the installed companion supports manual task updates on the target phone. | Pending |
| 7 | Cross-device verification and v1 release | Both devices agree after concurrent changes, retries, and a full daily workflow. | Pending |

## Acceptance checks

- [ ] Reopening Today or mentioning a saved routine twice creates one task for that day.
- [ ] Reordering on the laptop preserves a partial completion just saved on the phone.
- [ ] A retried **+1** or confirmed recap applies once. Conflicting edits surface the latest value.
- [ ] “Solved one today” preserves an existing 1/2. “Solved one more” proposes 2/2.
- [ ] Skipping a recording day keeps recording as the next Instagram step. X and LinkedIn can be checked off independently.
- [ ] Changing a routine target preserves historical quantities and streaks.
- [ ] An over-capacity plan shows the excess minutes before acceptance.
- [ ] Deletion offers undo. Failed and stale saves retain recoverable input.
- [ ] Returning to Today brings the next unfinished task into view. The last mobile row stays reachable above the add button.

Use the [delivery plan](PLAN.md) for phase scope and sequencing, [Architecture](ARCHITECTURE.md) for behavior, and [Design](DESIGN.md) for presentation. Mark work complete after its acceptance condition has been observed.
