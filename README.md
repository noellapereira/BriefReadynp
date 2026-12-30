# BriefReady

BriefReady turns a client request into a first-pass project brief with confirmed, unclear, and missing details, clarification questions, and detected conflicts.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173. Projects and edited briefs are stored in the current browser's local storage.

## LLM analysis

The API uses a LangGraph workflow and Google Gemini for semantic extraction. Add your key as `GEMINI_API_KEY` in `.env`; `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. Keep the key on the server and never put it in frontend code. Without a key, BriefReady falls back to local phrase/date/currency extraction for common request formats. `.env.example` shows the expected configuration.

The development server runs the Express API on port 3001 and Vite on port 5173. Set `PORT` in `.env` to change the API port.

## Deploy frontend and API separately

For a separate frontend and API deployment, set `VITE_API_URL` to the API's public origin (for example, `https://your-api.onrender.com`) in the frontend build environment. Leave it empty for local development, where Vite proxies `/api` to the Express server. Because Vite embeds this value at build time, rebuild and redeploy the frontend after changing it. Keep `GEMINI_API_KEY` configured only on the API service.