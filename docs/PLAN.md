# Delivery plan

Build and maintain a private planner on the laptop, with a phone companion that uses the same local database over a trusted Wi-Fi network. Verify each phase and record the results in [Progress](PROGRESS.md).

## Laptop website

### Phase 1 — Account and saved day

Run the React and TypeScript website on the laptop with a Node server, private owner sign-in, and SQLite. Implement the dated plan and task records, including stable IDs, a planning time zone, and one plan per owner per local date. [Architecture](ARCHITECTURE.md)

**Complete when** the owner can sign in on the laptop, save a task, sign out, and reopen the same plan. Refreshing Today must reuse that day’s plan. A signed-out session cannot read or change it.

### Phase 2 — Manual planning on Today

Build the desktop Today view from [Design](DESIGN.md). Support available time, task estimates, optional work, reordering, check-offs, partial quantities, next-step notes, deletion, and undo. Save individual changes so one edit cannot overwrite an unrelated update. Preserve draft input when a save fails.

**Complete when** the owner can plan 90 minutes, see the excess if tasks total 100 minutes, adjust the list, and accept it. After logging one of two LeetCode problems and reopening Today, the count reads **1/2** and the next unfinished task is visible.

### Phase 3 — Routines, history, and Progress

Generate daily tasks from saved routines. Support separate X and LinkedIn outcomes, distinct open-source and personal project work, optional research, and completion-driven Instagram recording and editing. Build the weekly snapshot on Today and the selectable seven-day chart, daily outcomes, and streak on Progress.

**Complete when** a sample week with a partial day and a missed day produces the expected counts and streak. Skipping a recording day keeps recording next. Changing a routine target leaves past days intact, and selecting a chart day shows the records behind its totals.

### Phase 4 — Gemini planning and recap

Check provider eligibility, data terms, and project quota for the intended configuration. Add a server-side adapter for morning notes and evening recaps. Match suggestions to saved task IDs, show the proposed changes, and apply a confirmed proposal once. Keep task editing available when AI is disabled or unavailable.

**Complete when** a morning note produces a reviewed proposal without duplicate tasks, and a confirmed recap distinguishes “one today” from “one more.” Verify that an unavailable provider preserves the note and a repeated confirmation leaves counts accurate. Record which provider configuration was tested and any availability limitation. Gemini remains disabled until its terms are confirmed for this personal-use app; manual planning is available throughout.

### Phase 5 — Private laptop release

Run the website locally on the laptop and exercise the full day. Check sign-in, planning, progress updates, the evening recap, and the next visit. Verify light and dark themes, keyboard reordering, visible focus, reduced motion, and save recovery. Keep the service bound to the laptop; use the separate mobile development mode only when a phone needs local access.

**Website complete when** the owner can run the daily workflow locally, Phases 1–4 have passed their checks, and the Progress view agrees with saved outcomes. Record the revision and verification results in [Progress](PROGRESS.md).

## Mobile companion

### Phase 6 — Mobile Today and manual editing

Build the phone layout against the laptop’s account and task service. Support a focused Today list, add/edit, check-offs, deletion, and a shared focus timer. Refresh on open, when the phone returns to the foreground, and periodically while the timer is active. Keep Gemini and detailed analytics on the laptop.

**Complete when** the owner can open the companion from a phone browser on the same home Wi-Fi or phone hotspot, edit the laptop’s plan, and see saved changes on both devices. Verify the timer follows starts, pauses, resumes, and resets across devices.

### Phase 7 — Cross-device verification and v1 release

Exercise a real handoff. Create a plan on the laptop, update it on the phone, reorder tasks in an already-open laptop session, and return to the phone. Start and pause the focus timer from each device and confirm both countdowns agree. Test conflicting changes to the same task, a failed phone save, and a laptop recap based on stale data.

**v1 complete when** both devices converge on the same plan and timer state, a retry applies once, and failed edits remain recoverable. Confirm the laptop’s stats reflect the phone’s saved work and record the results in [Progress](PROGRESS.md).
