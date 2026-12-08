# Design specifications

The laptop is a place to plan and reflect. The phone is a pocket checklist. The two interfaces share task names, ordering, progress, and color meanings. Each has its own composition, type scale, and primary actions.

## Materials and color

Use solid surfaces for reading, typing, and charts. Reserve Liquid Glass for a small set of navigation and action controls. Tint glass over flat backgrounds to preserve definition. Use one prominent action in each state. The project’s design references are [Apple’s Liquid Glass guidance](https://developer.apple.com/videos/play/wwdc2025/219/) and the [Liquid Glass repository’s screen layout guide](https://liquidglass.onemorethink.dev/docs/layout).

| Token | Light | Dark | Application |
| --- | --- | --- | --- |
| Website background / surface | `#F7F7F5` / `#FFFFFF` | `#171819` / `#222426` | Warm canvas with solid writing and reading surfaces. |
| Phone background / surface | `#F2F2F7` / `#FFFFFF` | `#101012` / `#1C1C1F` | Cool canvas with grouped lists and form sheets. |
| Primary / secondary text | `#202124` / `#5D626B` | `#F5F5F7` / `#B4B7BF` | Titles and task text / estimates, dates, and progress detail. |
| Accent | `#175CD3` | `#8AB4FF` | Active controls, selection, and keyboard focus. On solid accent fills use white text in light mode and dark ink in dark mode. |
| Completion | `#24734D` | `#78D9A4` | Pair with a checkmark, count, or text label. |
| Error / destructive | `#B42318` | `#FF9B93` | Pair with an explicit action or explanation. |

Follow the device theme. Keep glass behind labels readable over the full scroll range. Use opaque controls when transparency is reduced or when the backdrop compromises contrast.

## Type and dimensions

Use `system-ui, -apple-system, "Segoe UI", sans-serif`. Regular weight for reading, semibold for headings and the current task, tabular numerals for counts and durations. The values below are baseline CSS pixels; content and controls expand with text scaling.

| Element | Laptop website | Phone companion |
| --- | --- | --- |
| Page title | 36 px type / 42 px line | 32 / 38 |
| Section heading | 20 / 26 | 20 / 26 |
| Task text | 16 / 24 | 17 / 24 |
| Metadata | 14 / 20 | 15 / 20 |
| Actions | 16 / 24, 40 px toolbar controls | 17 / 22, 48 px touch targets |
| Spacing | 8 px base, 32 px between sections, 16 px panel corners | 20 px outer margin, 12 px between groups, 18 px group corners, 24 px sheet top corners |

Use consistent line icons for actions and visible words for choices. Separate adjacent glass controls by at least 8 px or put related actions in a shared group.

## Website system

### Today

Place the glass **Today / Progress** switch in the top bar. Use a wide planning column and a narrower weekly summary. At narrow laptop widths, move the summary beneath the date as a compact line. Keep the weekly snapshot visible on the initial visit.

| State | Composition and action |
| --- | --- |
| Morning | Date, streak and weekly snapshot, a multiline field labeled “What do you want to get done today?”, the tinted **Organize my day** button, and manual entry beside it. |
| Generating | Keep the note visible. Change the main action to **Organizing…** and prevent repeat submission. On failure, preserve the note and offer retry or manual entry. |
| Preview | Show ordered tasks with editable durations, available time, planned total, and any overage. Label optional items. **Accept plan** commits the preview. |
| Accepted | Collapse the composer and put the list first. Mark the first unfinished task with a narrow accent and **Up next**. Show partial quantities and estimates directly in the row. |
| Evening | **Update my day** opens a recap field. Preview changes such as **LeetCode 1/2 → 2/2** before confirmation. |

### Progress

Show one seven-day chart with selectable days, a streak, and weekly consistency. Selecting a day reveals the underlying outcomes, including partial progress. Keep the date, value, and selected state readable by keyboard and in text. On a new account, display a neutral empty state explaining that completed work will appear here.

The chart shows completed task counts and keeps each day selectable, including days with zero completed tasks. The outcomes panel shows the selected day’s goal and task counts. Arrow controls move between seven-day windows. On Today, the sidebar shows the latest goal days, current streak, and a goal selector for required tasks. The Routines dialog edits the schedule and defaults used to create future tasks.

### Repository component choices

Use **GlassTabs** for view switching, **GlassActionButton** for the prominent Gemini action, and **GlassDropdownMenu** for occasional row actions. Keep the writing surface, chart, and task rows plain. Reordering is available by keyboard through **Move up** and **Move down**. [Tabs](https://liquidglass.onemorethink.dev/docs/tabs) · [Action button](https://liquidglass.onemorethink.dev/docs/action-button) · [Dropdown menu](https://liquidglass.onemorethink.dev/docs/dropdown-menu)

Phase 2 uses **GlassButton** for Add task, Accept plan, sign-in, sign-out, and undo. **GlassDropdownMenu** holds editing, ordering, and deletion. The frosted top bar frames a solid task list and time budget. The task editor uses a native dialog for keyboard focus and Escape. The Liquid Glass button and dropdown sources come from the project’s component registry and carry its MIT notice in `src/vendor/liquid-glass/LICENSE`. [Button](https://liquidglass.onemorethink.dev/docs/button) · [Registry documentation](https://liquidglass.onemorethink.dev/docs/installation)

## Phone system

Open directly to **Today**, the date, and one grouped list in the same order as the laptop. Mark the first unfinished row **Up next**. Float a tinted **+ Add task** button above the bottom safe area and leave enough scroll padding to reach the last task. The phone scope is manual task management.

| Action | Behavior |
| --- | --- |
| Complete | A leading circle checks off a single-step task. Keep the row in place during feedback so the list stays steady under the thumb. |
| Increment | For counted tasks show the current value and a trailing **+1** action. When the target is reached, show completion. Editing the quantity lets the owner correct a mistake. |
| Add | Open a bottom sheet and focus **Task name**. Duration is optional. An empty day uses the same add action. Keep **Save** reachable with the keyboard open. |
| Edit | Tap the title to open the same sheet with existing values. Keep progress controls distinct from the row’s edit target. |
| Delete | Open **••• → Delete task**. Show **Task deleted · Undo** above the floating button. |
| Save or retry | Keep normal success feedback quiet. On a failed write, preserve the edit and show **Couldn’t save · Retry**. |

## Motion and accessibility

Use brief motion for selection changes, checks, and sheet transitions. Let the interface settle when idle. Honor reduced motion with immediate state changes and preserve all actions in the CSS fallback when WebGL2 is unavailable. On the web, model these preferences explicitly; native material behavior does not automatically transfer to a web app. [Project demo and fallback behavior](https://liquidglass.onemorethink.dev/)

Give icon-only controls accessible names and visible focus. Keep logical keyboard order, return focus when a sheet closes, and announce save failures and confirmed progress changes. Provide visible alternatives to gestures. Verify contrast with actual glass backdrops, large text on the phone, and keyboard access on the laptop before release.
