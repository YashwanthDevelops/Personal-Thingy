# Personal Thingy

A personal daily planner for placement preparation, project work, and publishing. Plan the day on a laptop, update tasks from a phone, and keep one shared record of what got done.

The laptop workspace pairs a weekly performance snapshot with an editable daily plan. Gemini can turn a morning note into a proposed task list or an evening recap into progress updates. The mobile companion opens directly to today’s list for quick manual edits and check-offs.

Phase 1 includes private sign-in, a saved Today view, and manual task creation.

## Run locally

Install Node.js 24 or later and run these commands.

```sh
npm ci
npm run setup
npm run dev
```

Save the password printed by setup in your password manager. Open the URL Vite prints and sign in with that password. The app saves your plan in `data/planner.sqlite`.

Use `npm test` to verify the saved-plan flow. Use `npm run build` followed by `npm start` to serve the production build locally.

## Project documents

- [Delivery plan](docs/PLAN.md) — complete the laptop website, then build the mobile companion.
- [Architecture](docs/ARCHITECTURE.md) — scope, data model, sync, and AI boundaries.
- [Design](docs/DESIGN.md) — website and mobile layouts, visual specifications, and interaction states.
- [Progress](docs/PROGRESS.md) — milestone status and acceptance checks.
