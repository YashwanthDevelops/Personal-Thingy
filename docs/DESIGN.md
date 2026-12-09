# Design specifications

The laptop is a place to plan and reflect. The phone is a pocket checklist. The two interfaces share task names, ordering, progress, and color meanings. Each has its own composition, type scale, and primary actions.

## Materials and color

Use solid surfaces for reading, typing, and charts. Reserve Liquid Glass for a small set of navigation and action controls. Tint glass over flat backgrounds to preserve definition. Use one prominent action in each state. The project’s design references are [Apple’s Liquid Glass guidance](https://developer.apple.com/videos/play/wwdc2025/219/) and the [Liquid Glass repository’s screen layout guide](https://liquidglass.onemorethink.dev/docs/layout).

| Token | Light | Dark | Application |
| --- | --- | --- | --- |
| Website background / surface | `#FFFFFF` / `#FFFFFF` | `#FFFFFF` / `#FFFFFF` | Fixed light appearance. White canvas with a blue-gray dotted grid and solid reading surfaces. |
| Phone background / surface | `#F2F2F7` / `#FFFFFF` | `#101012` / `#1C1C1F` | Cool canvas with grouped lists and form sheets. |
| Website primary / secondary text | `#171B22` / `#535E6E` | `#171B22` / `#535E6E` | Titles and task text / estimates, dates, and progress detail. |
| Accent | `#175CD3` | `#175CD3` | Active controls, selection, and keyboard focus. Use white text on solid accent fills. |
| Website task completion | `#175CD3` | `#175CD3` | Pair with a checkmark, count, or text label. |
| Website error / destructive | `#A52920` | `#A52920` | Pair with an explicit action or explanation. |

Keep the laptop website in its approved light appearance regardless of the operating system theme. Keep glass behind labels readable over the full scroll range. Use opaque controls when transparency is reduced or when the backdrop compromises contrast.

## Type and dimensions

Use the device system font with San Francisco on Apple platforms and Segoe UI on Windows. Use regular weight for reading, semibold for headings and the current task, and tabular numerals for counts and durations. Content and controls expand with text scaling.

| Element | Laptop website | Phone companion |
| --- | --- | --- |
| Page title | 36–52 px type with 1.08 line height | 32 / 38 |
| Section heading | 21 / 26 | 20 / 26 |
| Task text | 17 / 24 | 17 / 24 |
| Metadata | 14 / 20 | 15 / 20 |
| Actions | 16 / 24, 40 px toolbar controls | 17 / 22, 48 px touch targets |
| Spacing | 8 px base, 32 px between sections, 16 px panel corners | 20 px outer margin, 12 px between groups, 18 px group corners, 24 px sheet top corners |

Use consistent line icons for actions and visible words for choices. Separate adjacent glass controls by at least 8 px or put related actions in a shared group.

## Website system

The approved desktop sketches define the layout. Use Apple’s light system background white (`#FFFFFF`) with blue-gray dots on a 20 px grid. Keep the dots visible in margins and open space and use solid white under text. Keep `#175CD3` for actions and selection. The laptop site always uses this light appearance, even when the operating system is set to dark. [Apple system background](https://developer.apple.com/documentation/uikit/uicolor/systembackground)

A folded checkmark, centered **Today / Progress / Settings** tabs, a goal streak shortcut and Sign out form the shared header.

| View | Layout and behavior |
| --- | --- |
| Today, empty | Date and Today heading above a wide Gemini note field alongside Manual entry. Show AI availability beside the composer. |
| Today, with tasks | Completion count, Manual entry and AI entry above one ruled checklist. Place the focus timer at right. Keep the daily goal, budget and plan acceptance under Plan details. |
| AI entry | Morning plan and evening recap share a composer. Give analysis and review distinct states. Keep drafts on errors and require confirmation. |
| Focus timer | Choose a task and duration. Start, pause, resume and reset. Announce completion in the app and offer a browser notification with permission. |
| Progress | Four metrics above a 26-week activity calendar. Blue intensity tracks finished tasks. Selecting a day reveals its saved outcomes and partial quantities. Task totals cover the displayed range and streaks cover all saved goal days. |
| Settings | One list for routines and Gemini availability. |

Use registry GlassTabs for navigation and AI modes, GlassButton for short actions, GlassDropdownMenu for task menus, GlassActionButton for AI analysis, GlassDialog for manual entry and routines, GlassBadge for Gemini status, and Switch for timer notifications. The registry source and its MIT notice live in `src/vendor/liquid-glass`. Use the components’ press, selection and loading animations. Honor reduced motion and reduced transparency. [Liquid Glass registry](https://liquidglass.onemorethink.dev/docs/installation)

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
