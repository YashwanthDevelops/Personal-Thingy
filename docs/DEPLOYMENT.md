# Website deployment

Phase 5 targets Render with one Node web service and a persistent disk for SQLite. The `render.yaml` blueprint and `Dockerfile` are ready to deploy from the GitHub repository.

## Cost and storage

Render’s current small paid web service is listed at **$7/month**. Persistent SSD storage is listed at **$0.25/GB/month**; this configuration requests 1 GB, for an estimated **$7.25/month before tax**, subject to provider pricing changes. Render’s free web services do not support persistent disks, so they are not suitable for the current SQLite setup. The service is single-instance and sign-in protected. [Render compute and disk pricing](https://render.com/pricing) · [Persistent disk behavior](https://render.com/docs/disks) · [Free service limits](https://render.com/docs/free)

## First deployment

1. Create or sign in to a Render account and connect the `YashwanthDevelops/Personal-Thingy` GitHub repository.
2. Create a Blueprint instance from the repository root. Review the service plan and 1 GB disk charge before confirming it.
3. Wait for the health check at `/healthz` to pass. Render sets `RENDER_EXTERNAL_URL`; the server uses it to validate form origins and mark the session cookie secure. If a custom domain is added, set `APP_ORIGIN` to its HTTPS origin.
4. Open the service’s Shell tab and run `npm run setup`. Save the generated owner password in a password manager. Do not paste it into Git, source files, or this chat. Use `npm run reset-password` from the same shell if it is lost.
5. Sign in at the HTTPS service URL. Confirm a task persists after refresh and after a service redeploy. Keep Gemini disabled unless its current terms and data practices are suitable for this use.

The Shell tab requires a paid web service. Do not deploy the service until you are comfortable with the displayed recurring cost. The database volume is not included in Git and is not part of deploy images.

## Local production preview

```sh
npm ci
npm run build
npm start
```

The local production preview uses `.env` values and `data/planner.sqlite`. Keep both out of Git. Use a separate database file for any release rehearsal.
