# Design specifications

The laptop is a place to plan and reflect. The phone is a pocket checklist. The two interfaces share task names, ordering, progress, and color meanings. Each has its own composition, type scale, and primary actions.

## Materials and color

Use solid surfaces for reading, typing, and charts. Reserve Liquid Glass for a small set of navigation and action controls. Tint glass over flat backgrounds to preserve definition. Use one prominent action in each state. The project’s design references are [Apple’s Liquid Glass guidance](https://developer.apple.com/videos/play/wwdc2025/219/) and the [Liquid Glass repository’s screen layout guide](https://liquidglass.onemorethink.dev/docs/layout).

| Token | Light | Dark | Application |
| --- | --- | --- | --- |
| Website background / surface | `#F6F4F2` / `#FFFFFF` | `#F6F4F2` / `#FFFFFF` | Fixed light appearance. Warm white canvas and quiet reading panels. |
| Phone background / surface | `#F2F2F7` / `#FFFFFF` | `#101012` / `#1C1C1F` | Cool canvas with grouped lists and form sheets. |
| Website primary / secondary text | `#161E42` / `#4B5876` | `#161E42` / `#4B5876` | Titles and task text / estimates, dates, and progress detail. |
| Accent | `#0755E4` | `#0755E4` | Active controls, selection, and keyboard focus. Use white text on solid accent fills. |
| Website task completion | `#175CD3` | `#175CD3` | Pair with a checkmark, count, or text label. |
| Website error / destructive | `#A52920` | `#A52920` | Pair with an explicit action or explanation. |

Keep the laptop website in its approved light appearance regardless of the operating system theme. Keep glass behind labels readable over the full scroll range. Use opaque controls when transparency is reduced or when the backdrop compromises contrast.

## Type and dimensions

Use the device system font with San Francisco on Apple platforms and Segoe UI on Windows. Use regular weight for reading, semibold for headings and the current task, and tabular numerals for counts and durations. Content and controls expand with text scaling.

| Element | Laptop website | Phone companion |
| --- | --- | --- |
| Page title | 36 / 40 | 32 / 38 |
| Section and dialog heading | 22 / 26 | 20 / 26 |
| Task text | 17 / 24 | 17 / 24 |
| Metadata | 14 / 20 | 15 / 20 |
| Fields and actions | 40 px toolbar controls, 48 px glass fields and sheet actions, 44 px narrow touch targets | 17 / 22, 48 px touch targets |
| Spacing | 8 px base, 32 px between sections, 16 px panel corners | 20 px outer margin, 12 px between groups, 18 px group corners, 24 px sheet top corners |

Use consistent line icons for actions and visible words for choices. Separate adjacent glass controls by at least 8 px or put related actions in a shared group.

## Website system

The updated desktop design uses a warm white backdrop with soft, rounded panels and blue glass controls. The laptop site always uses this light appearance, even when the operating system is set to dark.

A clean text-only **Momentum** wordmark leads the floating header. A large centered **Today / Board / Progress / Settings** capsule and separate capsules for the streak and Sign out complete it. On narrow screens, the tabs sit on a second row.

| View | Layout and behavior |
| --- | --- |
| Today, empty | Show Add task. Offer the note composer when Gemini is available. |
| Today, with tasks | Put Tasks and Add task above the left panel. Put the completion count, daily goal shortcut and progress bar above the ruled checklist. Give the circular Glass Checkbox, Up next label and menu fixed slots. Place the timer and Plan details at right, with a compact session shortcut above the list on narrow layouts. |
| Task editor | Show Task name and Estimate first. Group target quantity, next step and optional status under More details. Expand it when editing a task with any of those values set. |
| AI entry | Morning plan and evening recap share a composer. Put retry feedback below the note. Focus the review heading when suggestions arrive and require confirmation. |
| Focus timer | Show remaining time inside a semicircle above Duration and Task. Fill the arc from 0% to 100% as the session elapses, hold on pause, and clear on reset. Keep the primary button in the same position. Announce completion in the app and offer a browser notification with permission. |
| Board | Fill the available viewport beneath the navbar with the complete embedded Excalidraw workspace. Remove a separate page heading and card chrome. Show the quiet save status alongside Excalidraw’s toolbar and keep the canvas large on narrow screens. |
| Progress | Place the four metrics in one panel with captions below the values. Give the activity calendar and selected day separate panels. Keep the selected day visible in the 26-week calendar, and pin the previous and next day buttons beside the wrapping date. |
| Settings | Group Routines and Gemini in one panel with icons on the left and their controls on the right. The Gemini switch controls AI entry in this browser when the server offers Gemini. Use New routine and Edit routine headings for the corresponding forms. |

Use registry GlassTabs for navigation and AI modes, GlassButton for short actions, GlassDropdownMenu for task menus, GlassActionButton for AI analysis, and GlassDialog for task entry and routines. Use GlassInput for the main fields, GlassSelect for pickers, Switch for preferences, and Checkbox for task controls. The registry source and its MIT notice live in `src/vendor/liquid-glass`. [Liquid Glass registry](https://liquidglass.onemorethink.dev/docs/installation)

Keep sheet titles and actions in place when the body scrolls. The routine list uses grouped rows with a chevron to show each row opens an editor. Keep the timer on a quiet reading surface and align its controls on 48 px rows. Use the kit’s press, menu, and dialog animations, with a short reveal when switching planner views. Honor reduced motion and reduced transparency.

Today uses one page scroll with no separate task column scrollbar. Animate task insertion, removal and undo after the saved plan changes, and let the remaining rows move to their new positions.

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
