# Momentum

A private daily planner with Today, a persistent drawing board, Progress, and Settings. Set routines, track task progress, and sketch ideas on a full Excalidraw canvas.

## Run locally

Requires Node.js 24 or later.

```sh
npm ci
npm run setup
npm run dev
```

Save the password printed by setup, then sign in at the URL Vite prints. Data is stored locally in `data/planner.sqlite`.

If you lose the password, run `npm run reset-password` from the project folder.

## Phone companion

Run `npm run dev:mobile`, connect your phone to the laptop’s hotspot, and open the **Network** address printed in the terminal with `/mobile/` at the end. The phone companion shares the laptop’s local planner data. Keep the laptop awake while using it; this mode is intended for your private hotspot.

## Development

`npm test` runs the planner tests. `npm run build` checks and builds the website.

Gemini assistance is optional and disabled by default. See [Phase 4 notes](docs/PROGRESS.md#phase-4-implementation) before configuring a provider key.

The Board embeds [Excalidraw](https://github.com/excalidraw/excalidraw) under its MIT license. Its saved scene is stored with the planner’s local SQLite data.

[Deployment](docs/DEPLOYMENT.md) · [Roadmap](docs/PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [Design](docs/DESIGN.md) · [Progress](docs/PROGRESS.md)
