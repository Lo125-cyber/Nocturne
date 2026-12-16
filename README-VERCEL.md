# Nocturne V3.8 – Vercel frontend deploy patch

Stop the local servers, back up the project, and merge these files into the existing Nocturne folder. Do not delete the local AI backend or weights.

The patch disables AI requests in production builds; `npm run dev` continues to support the local FastAPI service. It does not deploy the AI backend or change video quality.

Use Node 22.12+ (22.x on Vercel). Run `npm ci` and `npm run build`. Import a private GitHub repository in Vercel, framework Vite, root folder containing package.json, output dist. Or use `npx vercel login` then `npx vercel --prod`. Only publish media you have permission to distribute.

Do not commit .venv, job uploads, .env files or checkpoint weights. If already tracked, remove them from the Git index before pushing; .gitignore does not untrack existing files. For a frontend-only CLI upload, .vercelignore excludes backend and training artifacts. The source Hàn Lập MP4 in public is about 77.6 MB; keep it if authorized, or replace it with an authorized compressed asset.

Cloud AI requires a separate secured GPU service, authenticated API, job queue and durable storage; this patch is not that service.
