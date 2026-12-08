# Personal Thingy

A private daily planner for budgeting your time and tracking what you finish. The laptop workspace supports task estimates, optional work, and partial completion.

## Run locally

Requires Node.js 24 or later.

```sh
npm ci
npm run setup
npm run dev
```

Save the password printed by setup, then sign in at the URL Vite prints. Data is stored locally in `data/planner.sqlite`.

If you lose the password, run `npm run reset-password` from the project folder.

## Development

`npm test` runs the planner tests. `npm run build` checks and builds the website.

[Roadmap](docs/PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [Design](docs/DESIGN.md) · [Progress](docs/PROGRESS.md)
