# fridgy
AI Chef

Take a photo of your fridge (or pick one from the gallery): the server recognizes the ingredients with OpenAI and suggests 3–5 recipes. You can then edit the ingredient list and regenerate.

```
client/  Expo app (expo-router)     ->  POST /recipes/ingredients (multipart)
server/  NestJS API                 ->  POST /recipes/from-ingredients (JSON)
                                         \-> OpenAI (the key lives only here)

POST /recipes/from-image (ingredients and recipes in one call) is still available.
```

## 1. Run the backend

Requirements: Node 22+, Docker (for Postgres).

```bash
cd server
cp .env.example .env      # then fill in DB_PASSWORD, JWT_SECRET and OPENAI_API_KEY
npm install
npm run db:up             # Postgres on 127.0.0.1:5432
npm run start:dev         # http://0.0.0.0:3000
```

The server **refuses to start** if `OPENAI_API_KEY` is missing (env is validated on startup in `src/config/env.validation.ts`).

| Variable | Default | Notes |
|---|---|---|
| `OPENAI_API_KEY` | — | Required. Server only, never put it in the app |
| `OPENAI_MODEL` | `gpt-6.1-terra` | Must accept images and support structured outputs. `gpt-6-luna` is ~10x cheaper |
| `OPENAI_REASONING_EFFORT` | `low` | `none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max`, reasoning models only. gpt-6* has `none` (fastest) but no `minimal` |
| `OPENAI_TIMEOUT_MS` | `50000` | Keep it below the app's 60 s timeout |
| `OPENAI_IMAGE_DETAIL` | `high` | `low`/`high`/`auto` |
| `OPENAI_MAX_OUTPUT_TOKENS` | `6000` | Includes reasoning tokens |
| `RESPONSE_CACHE_TTL_SECONDS` | `86400` | Cache for identical photos and ingredient lists; `0` disables |
| `RESPONSE_CACHE_DIR` | `.cache/responses` | Where the cache is kept between restarts |
| `OPENAI_PROMPT_CACHE` | `on` | Explicit prompt cache breakpoint, GPT-5.6 and later |
| `PORT` | `3000` | |

Quick check, from the `server/` folder:

```bash
curl -F image=@../client/assets/img/camera-bg.jpg -F language=en localhost:3000/recipes/from-image
curl -H 'content-type: application/json' \
     -d '{"ingredients":["egg","cheese","spinach"],"language":"en"}' \
     localhost:3000/recipes/from-ingredients
```

Speed, cost and accuracy are measured with `npm run eval`, see `server/eval/README.md`.

Tests:

```bash
npm test                                                     # unit (RecipesService with OpenAiService mocked)
npx vitest run --config vitest.config.e2e.ts test/recipes.e2e-spec.ts   # e2e for /recipes/from-image, no DB or OpenAI needed
```

## 2. Point the app at the backend

A phone can't reach `localhost` on your computer. Use your computer's **LAN IP**, and keep the phone on the same Wi-Fi:

```bash
ipconfig getifaddr en0        # macOS; on Windows: ipconfig, "IPv4 Address"
```

```bash
cd client
cp .env.example .env
# .env
EXPO_PUBLIC_API_URL=http://192.168.1.23:3000
```

Check it from the phone's browser first: `http://192.168.1.23:3000/health` should answer. If it doesn't, allow Node through the macOS firewall.

| Where the app runs | `EXPO_PUBLIC_API_URL` |
|---|---|
| Physical iPhone / Android | `http://<LAN IP>:3000` |
| iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` |

`EXPO_PUBLIC_*` variables are bundled into the app and anyone can read them, so they contain only the server URL, never keys. Restart `npx expo start` after changing `.env`.

## 3. Run the app

```bash
cd client
npm install
npx expo start            # scan the QR code with Expo Go
```

The flow uses native modules (`expo-image-manipulator`, `expo-network`). Expo Go already includes them. For a dev build, rebuild after pulling: `npx expo run:ios` / `npx expo run:android`.

Flow: Home → **Сканировать продукты** → take a photo or pick one from the gallery → Preview → **Найти рецепты** → Results (edit the ingredient chips, **Обновить рецепты**) → Recipe.

## How it works

- **Server** (`server/src/recipes/`): `RecipesController` takes the upload in memory (max 10 MB; JPEG/PNG/WEBP checked by file signature, not by the client's header). `RecipesService` asks `OpenAiService`, a wrapper around the `openai` SDK that uses the Responses API with a zod JSON schema, then ranks recipes by how many recognized ingredients they use and caps them at 5. When the photo has no food, both arrays are empty and the response has a `message`. Routes are rate-limited to 10 requests/min per IP.
- **Errors**: `AllExceptionsFilter` always returns JSON `{ statusCode, message }`: 400 invalid input, 413 file too large, 429 rate limit, 502 OpenAI failure, 504 OpenAI timeout. OpenAI error text and the key are never sent to the client.
- **App** (`client/src/app/recipes/`): the photo is resized to 1024 px and re-encoded as JPEG (this also converts iPhone HEIC) before upload. Requests go through TanStack Query with a 60 s timeout and one automatic retry for network/502 errors. Without network, requests pause and resume on their own.
- **Shared types**: `server/src/recipes/recipes.types.ts` and its copy `client/src/api/recipes.types.ts`. Change both together.
