# Ethiopian Student Hub

A React + Vite website that helps Ethiopian students explore universities and TVET colleges, with Supabase authentication, user profiles, and a built-in AI study assistant ("Hub Assist").

## Tech stack

- React 19 + Vite (plain JSX, CSS Modules)
- Supabase (auth, profiles, avatars, AI chat history) - client in `src/lib/supabaseClient.js`
- AI assistant: OpenAI API called from a secure server-side endpoint (`api/chat.js`, Vercel serverless function)

## Setup

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev
```

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env` (frontend) | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | `.env` (frontend) | Public anon/publishable key |
| `VITE_API_BASE_URL` | mobile app builds only | Absolute URL of the deployed site (hosts `/api/chat`) |
| `VITE_SITE_URL` | mobile app builds only | Real site URL for Supabase email confirmation links |
| `OPENAI_API_KEY` | `.env` (server-side only) | Secret key for the AI assistant. **Never** prefix with `VITE_`. |
| `OPENAI_MODEL` | optional, server-side | Override the model (default: `gpt-4o-mini`) |
| `AI_RATE_LIMIT_MAX` / `AI_RATE_LIMIT_WINDOW_MS` | optional, server-side | Rate limit for `/api/chat` per IP per window (default 20 / 5 min) |
| `ALLOWED_ORIGINS` | optional, server-side | Extra CORS origins allowed to call `/api/chat` (comma-separated) |

### Database migrations

Run each script once in Supabase Studio → SQL Editor (all are idempotent):

1. `supabase/admin-setup.sql` - profiles table, admin roles, RLS
2. `supabase/profile-setup.sql` - profile fields, avatar storage bucket
3. `supabase/ai-chat-setup.sql` - **AI chat history tables (`ai_conversations`, `ai_messages`) with owner-only RLS**

## AI assistant ("Hub Assist")

- Floating button in the bottom-right corner opens the chat panel on any page.
- The browser only calls the serverless endpoint `POST /api/chat`; the OpenAI key never reaches the client.
- Server-side features: system prompt with agent rules, keyword retrieval over the site's institution data (`api/_lib/knowledge.js`), request sanitization, timeouts, and IP-based rate limiting.
- Signed-in users get their conversations saved to `ai_conversations`/`ai_messages` (RLS-protected). Guests can chat without persistence.
- Locally, `vite.config.js` serves the same `api/chat.js` handler at `/api/chat`, so `npm run dev` works out of the box.

To test locally: set `OPENAI_API_KEY` in `.env`, run `npm run dev`, click the chat button, and send a message.

## Deploying to Vercel

1. Import the repository into Vercel (framework preset: Vite).
2. Add the environment variables above in *Project → Settings → Environment Variables* (at minimum `OPENAI_API_KEY` plus the two `VITE_SUPABASE_*` values).
3. Deploy. `vercel.json` pins the build command and output directory; files in `api/` automatically become serverless functions at `/api/*`.

## Mobile app (Capacitor)

The Android app wraps the production web build (`dist/`) in a native WebView; the AI chat calls the deployed `/api/chat` endpoint over CORS.

**Prerequisites:** Node, JDK 17, [Android Studio](https://developer.android.com/studio) (SDK 35). iOS builds additionally require macOS + Xcode.

```bash
# 1. Build with app-specific env vars set:
#    VITE_API_BASE_URL=https://your-app.vercel.app
#    VITE_SITE_URL=https://your-app.vercel.app
npm run build

# 2. Generate/sync native projects (android/ is already committed):
npx cap sync          # or: npm run cap:sync (builds first)

# 3. Open and run from Android Studio:
npx cap open android  # then Run ▶ on a device/emulator
```

Notes:

- Custom icons/splash: drop `icon.png` (1024px) and `splash.png` (2732px) in `resources/` and run `npx @capacitor/assets generate`.
- Email confirmation links open the website (via `VITE_SITE_URL`), not the app.
- The hardware back button closes the AI panel → navigates home → exits.

## Scripts

```bash
npm run dev      # local dev server (includes /api/chat)
npm run build    # production build to dist/
npm run preview  # preview the production build locally
npm run lint     # oxlint
```
