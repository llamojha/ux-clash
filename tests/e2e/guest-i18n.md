# Guest rooms e2e (English and Spanish)

Browser coverage for stage D of the guest-rooms plan. It is a plain Node script driving
Playwright. Playwright is **not** a product dependency and is not added to `package.json`.

## Safety

- Local only. `BASE_URL` must be `127.0.0.1` or `localhost`; the script refuses anything else.
- No real Supabase. The script starts a stand-in on `127.0.0.1:$FAKE_PORT` (default 54321) that serves
  the repo's own challenge catalog and answers every auth call as signed-out. The dev server must be
  pointed at it (below). Rooms use the in-memory store.
- Records only: pass/fail JSON (`report.json`), method/host/path of each request (`requests.json`,
  no query string, headers or cookies) and PNG screenshots of synthetic data (nicknames Ana, Ben, Zoe).
  No Playwright trace zips are written because they contain cookies and headers.

## Prerequisites

- Node 22.6+ (the script imports the repo's `src/lib/i18n/*.ts` for expected strings, with
  `--experimental-strip-types`).
- Playwright 1.5x installed somewhere (`PLAYWRIGHT_MODULE=<path to the playwright package>` or resolvable
  as `playwright`) and a Chromium it can launch. If the bundled browser is missing, point
  `CHROMIUM_PATH` at a Chromium or headless-shell binary. If Playwright cannot load, the script exits 2
  with `MISSING CAPABILITY`; no coverage is claimed in that case.
- Repo dependencies installed (`node_modules/monaco-editor` is served locally to the page instead of the CDN).

Runner used for the recorded run: Playwright 1.58.2 (from another checkout) with
`chrome-headless-shell` 1254 via `CHROMIUM_PATH`, Node 22.12, Linux arm64.

## Run

```sh
# terminal 1: dev server on loopback, memory store, stand-in Supabase URL
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=fake-anon \
UXC_ROOMS_ENABLED=true UXC_ROOMS_STORE=memory \
  npx next dev --hostname 127.0.0.1 --port 3100

# terminal 2: start the script AFTER the dev server is ready (it hosts the stand-in)
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright CHROMIUM_PATH=/path/to/chrome-headless-shell \
BASE_URL=http://127.0.0.1:3100 E2E_OUT=/some/dir \
  node --experimental-strip-types --disable-warning=ExperimentalWarning \
       --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/e2e/guest-i18n.mjs
```

The dev server only needs the stand-in URL; the script hosts the stand-in while it runs. `E2E_ONLY=es-desktop` (or `en-mobile`,
`es-mobile`, `en-desktop`) runs one journey; `E2E_ONLY=extras` runs only the stubs, seat-loss and public
checks. Exit code 0 = every check passed, 1 = failures, 2 = Playwright missing.

## What it covers

Journeys (host language `es` and `en`, each at 1280x800 and 360x740), four signed-out contexts
(host, Spanish player, English player, outsider):

- Home guest entry, create form by keyboard, non-default challenge (analytics-dashboard-w2), 45/5 minute times.
- Share link, join by code on the home page and by link, nickname by Enter, reload, new tab.
- Lock/unlock, outsider shut out when locked, duplicate nickname, host-only controls (API 403/401).
- Start; Spanish seat sees the Spanish original, English seat sees the reviewed English copy of the same
  challenge; the canonical challenge JSON is identical for host, ES and EN seats.
- Mid-draft language switch (draft, room URL, deadline, request count, leaked strings), switch back.
- Submit both designs, resubmit (replaces, no duplicate), voting, no vote button for own design,
  self-vote 403, no tallies or ranks for seats and outsider while voting, polite vote announcement.
- Language switch in voting (vote state kept, no repeat POST), host switch keeps its timer.
- Close; ranks equal for host, ES and EN; no votes after closing.
- Seat cookies are HttpOnly, SameSite=Lax, path `/api/rooms`; deleted and invalid cookies.
- No GitHub CTA text, no OAuth/likes/submissions requests from any room actor, no hydration warnings,
  no horizontal overflow at 360 px on the create, host, gallery pages and the editor.

Extras (per language and width): the create form against stubbed HTML 500, JSON server_error, malformed
200, transport failure, rooms_disabled, bad_origin, too_large, 429 with Retry-After, and a field error
(localized message, no raw text, inputs preserved, button restored, exactly one request); room GET 500
with retry recovery; unknown room; deleted seat on submit (rejoin link, draft kept); every public route
in both languages; signed-out `POST /api/likes` and `POST /api/submissions` still 401 and `/profile` leaves
the page.

## Known limits

- Language switch uses the selector (`router.refresh`); the cookie-only path is covered by starting contexts
  in each language.
- Real screen readers are not driven; announcements are checked as live-region text.
- Page `history.length` grows while a preview iframe updates (iframe navigations join session history), so
  the Back button first steps the preview. This predates the i18n work; the script asserts top-level history
  through the Navigation API instead.
- While voting the host's API view carries live counts (service design); the script only asserts that
  seats and outsiders see none and that nobody sees ranks before closing.
- Preview/real-Supabase runs and `supabase/tests` are separate and need separately authorized disposable data.
