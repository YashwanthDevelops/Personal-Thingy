# Delivery plan

Complete the laptop website through Phase 5 before starting the mobile companion in Phase 6. The website establishes the account, database, and task operations that the phone will reuse. Verify each phase, record the results in [Progress](PROGRESS.md), and push the completed phase to GitHub before moving on.

## Laptop website

### Phase 1 — Account and saved day

Run the React and TypeScript website on the laptop with a Node server, private owner sign-in, and SQLite. Target a single Node host with a persistent disk for the Phase 5 release. Implement the dated plan and task records, including stable IDs, a planning time zone, and one plan per owner per local date. [Architecture](ARCHITECTURE.md)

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

### Phase 5 — Website release and completion check

Deploy the private website and exercise the full day on the target laptop. Check sign-in, planning, progress updates, the evening recap, and the next visit. Verify light and dark themes, keyboard reordering, visible focus, reduced motion, and save recovery. Use two browser sessions to check simultaneous edits against the shared service.

**Website complete when** the owner can run the daily workflow on the deployed laptop site, Phases 1–4 have passed their checks, and the Progress view agrees with saved outcomes. Record the release revision and verification results in [Progress](PROGRESS.md). This is the handoff to mobile development.

## Mobile companion

### Phase 6 — Mobile Today and manual editing

Build the phone layout against the released website’s account and task service. Add the home-screen install experience, grouped Today list, add/edit sheet, check-offs, **+1** for counted tasks, and delete with undo. Refresh on open and on return to the foreground. Keep Gemini and detailed analytics on the laptop.

**Complete when** the owner can launch the companion from the target phone’s home screen, open the laptop’s plan, make each kind of manual edit, and see the saved outcome on the laptop. Verify keyboard-open sheets, enlarged text, touch targets, and access to the last row above the add button.

### Phase 7 — Cross-device verification and v1 release

Exercise a real handoff. Create a plan on the laptop, log **1/2** on the phone, reorder tasks in an already-open laptop session, and return to the phone. Test conflicting changes to the same count, a failed phone save, a retried increment, and a laptop recap based on stale data.

**v1 complete when** both devices converge on the same order and quantities, a retry applies once, and failed edits remain recoverable. Confirm the laptop’s stats reflect the phone’s saved work and record the release results in [Progress](PROGRESS.md).
