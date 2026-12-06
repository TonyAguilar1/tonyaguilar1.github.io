# Flex Rates

Community-reported Amazon Flex block pay by warehouse. Drivers log what a block
actually paid (10 seconds), and everyone else can see real rates by station
before deciding whether a block is worth grabbing. Includes a standalone
profit calculator (gas cost, mileage deduction, real $/hr).

Not affiliated with, endorsed by, or sponsored by Amazon.

## Stack

- Next.js 14 (App Router), including API route handlers for all writes
- Supabase (Postgres + auto-generated REST API, free tier)
- Zod for server-side validation
- Jest + React Testing Library for tests
- No auth required for v1 — anonymous public read, writes go through the API

## Project structure

```
app/
  page.js                 page layout only: picks the section and wires components together
  hooks/useReports.js     loads reports + flag counts, handles flagging
  components/             one file per piece of UI (BrowseRates, LogBlockForm,
                          ProfitCalculator, StatsBar, TicketRow, Header, MapView,
                          WikiView, QAView, BulkImportView, ui.js)
  api/                    POST routes: reports, flags, questions, answers
lib/
  constants.js            stations, option lists, limits, rates (single source of truth)
  theme.js                colors, fonts, input styles
  validation.js           Zod schemas shared by every API route
  rateLimit.js            per-IP sliding-window rate limiter
  ids.js                  ID generation for every table
  money.js                exact cents/minutes conversion and formatting
  selection.js            quickselect and median
  stats.js                one-pass pay index, outliers, filtering, sorting
  calculator.js           profit calculator math in cents
  offersParser.js         OCR text parsing for the screenshot importer
  api.js                  browser helper for calling the API with consistent errors
  supabaseClient.js       browser client (reads only)
  supabaseServer.js       server client used by the API routes
__tests__/                unit, component, and API route tests
benchmarks/               before/after algorithm benchmarks (npm run bench)
```

## How writes work

The browser never inserts into Supabase directly. Every form posts to a route
in `app/api/`, which:

1. rate limits the request by client IP (`lib/rateLimit.js`, limits in `RATE_LIMITS`),
2. validates the body with Zod (`lib/validation.js`) and rejects unknown fields,
3. generates the row ID on the server, and
4. inserts the row, returning a short, safe error message if anything fails.

Reads still go straight from the browser to Supabase, since the data is public.

The rate limiter keeps its counts in server memory. That slows down casual
abuse, but on a serverless host each instance counts separately and resets on
a cold start. A shared store (for example Redis) is the next step if that
becomes a problem.

## How the pay statistics work

- **Exact money.** Pay is converted once into integer cents and block length
  into whole minutes (`lib/money.js`). All math and comparisons after that are
  on integers, so there are no floating-point surprises like 0.1 + 0.2.
  Values are written to the database as exact decimal strings ("72.30").
- **One index.** `buildPayIndex` (`lib/stats.js`) groups reports by city and
  station in a single O(N) pass using a Map. The stats bar, the map pins, the
  top warehouse, and the "Unusual rate" badges all read from that index.
- **Medians, not averages.** Station and overall rates are medians, computed
  with quickselect (`lib/selection.js`, expected O(n)). A station needs at
  least `MIN_REPORTS_TO_RANK` reports to be named top warehouse.
- **Outliers.** Within a station, a rate whose modified z-score
  (0.6745 x (x - median) / MAD) is above 3.5 is marked "Unusual rate"
  (Iglewicz and Hoaglin, 1993). It is shown, not deleted.
- **Flags.** Reports with `FLAG_HIDE_THRESHOLD` or more flags are left out of
  every statistic.
- **Duplicates.** The bulk importer builds a Set of fingerprints from recent
  reports, so checking a batch is O(n + m) instead of O(n x m).
- **IDs.** IDs use 12 hex characters from `crypto.randomUUID()` (48 bits)
  instead of a 4-digit number, so collisions are no longer a practical risk.

## Benchmarks

```bash
npm run bench   # old vs. new algorithms on generated data, with timings
```

## Tests

```bash
npm test               # run everything once
npm run test:watch     # re-run on save
npm run test:coverage  # with a coverage report
```

## 1. Set up Supabase (5 minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor > New query**, paste the contents of `supabase/schema.sql`, and run it. This creates the `reports` table with public read/insert policies.
3. Optionally run `supabase/seed.sql` the same way to add a handful of sample rows so the app isn't empty on day one.
4. Go to **Project Settings > API** and copy your **Project URL** and **anon public key**.

## 2. Configure the app

```bash
cp .env.local.example .env.local
```

Paste your Supabase URL and anon key into `.env.local`. `SUPABASE_SERVICE_ROLE_KEY`
is optional; see the comment in `.env.local.example`.

## 3. Run locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

## 4. Deploy

The fastest path is [Vercel](https://vercel.com):

1. Push this project to a GitHub repo.
2. Import the repo in Vercel.
3. Add the same environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `SUPABASE_SERVICE_ROLE_KEY`) in the Vercel project settings.
4. Deploy. Vercel's free tier covers this comfortably at low traffic.

## Updating an already-live database

If your Supabase project is already running, run these migrations in the SQL
Editor in order (skip any you've already run):
1. `migration_001_block_type.sql` — adds block type field to reports
2. `migration_002_wiki_qa.sql` — adds the wiki and Q&A tables
3. `migration_003_flags.sql` — adds community flagging for bad entries
4. `seed_wiki.sql` (optional) — five starter wiki articles

## Wiki and Q&A board

Two more sections alongside the pay data tool, switchable from the top nav:

- **Wiki**: read-only knowledge base for new drivers. Content lives in the
  `wiki_articles` table (created by `migration_002_wiki_qa.sql`). It's
  intentionally not publicly editable, since there's no accounts or
  moderation system yet — add or edit articles from the Supabase Table
  Editor. `seed_wiki.sql` has five original starter articles you can edit
  freely (getting started, block types, finding better blocks, taxes and
  mileage, safety basics).
- **Ask the Community**: a public, anonymous Q&A board. Anyone can post a
  question or answer one — same open trust model as the pay-data reports
  (public read/insert, no edit/delete from the client).

## Map view

The "Map" panel (visible next to Browse rates and Log a block) shows known
stations plotted with react-leaflet + OpenStreetMap (free, no API key
needed). Station coordinates live in `CITY_WAREHOUSES` in `lib/constants.js`.
Pins without a confirmed lat/lng fall back to a jittered point near the city
center. Replace `null` with real coordinates for any station you can confirm
the exact address of, e.g.:

```js
{ code: "VTX7", program: "Sub Same-Day", lat: 29.4512, lng: -98.4820 },
```

You can get coordinates for an address from Google Maps: right-click the pin
on the map and the lat/lng shown at the top is what you paste in.

## Bulk screenshot import

On the "Log a block" tab, there's a toggle between "Manual entry" and
"Import from screenshots." The screenshot importer:

1. Runs OCR entirely in the browser via [Tesseract.js](https://tesseract.projectnaptha.com/) — free, no API key, no per-scan cost. It downloads the OCR model from a CDN on first use.
2. Parses the extracted text against the Amazon Flex "Offers" screen layout (warehouse/program header, time range, duration + pay) using pattern matching in `lib/offersParser.js` (covered by `__tests__/lib/offersParser.test.js`).
3. **Always shows a review table before submitting anything** — every field is editable, and rows can be unchecked. This matters: OCR isn't perfect, and this app's value depends on the data being trustworthy, so nothing gets inserted without a human confirming it first.

Known limitations:
- Works best with clear, uncropped screenshots of the Offers list (matches the format shown in the app as of testing — Amazon can change this layout anytime, which would require updating the parsing patterns).
- Doesn't detect surge/boosted blocks automatically (not visually distinguished in the screenshots this was built against) — check that box manually in the review table if relevant.
- City/warehouse text is normalized against known San Antonio-area cities (`normalizeCity` in `lib/offersParser.js`) — extend that function as you add more cities.

## Data quality safeguards

A few layers of protection against duplicate or bad data, especially from bulk uploads:

- **Intra-batch duplicate collapsing** — if the same offer appears twice in one upload (overlapping screenshots), it's merged automatically before you even see it.
- **Cross-checked against recent data** — each parsed row is compared against reports from the same warehouse/city/pay/length submitted in the last few days. Likely duplicates are shown unchecked by default, so including them takes a deliberate choice.
- **Batch size cap** — a single submission is capped at 30 rows (`MAX_BATCH_ROWS` in `lib/constants.js`, also enforced by the API). Larger uploads process in multiple smaller submissions instead of one flood.
- **Rate limiting** — no more than 2 bulk batches per hour, enforced per IP by `POST /api/reports`. The browser also keeps a localStorage count so the user gets an immediate message, but the server is what actually enforces it.
- **Community flagging** — every entry on Browse rates has a "⚑ Flag" button anyone can use to mark it as wrong or spam. Entries flagged 3+ times get visually deprioritized (dimmed, outlined in red) rather than removed automatically — you still review and delete flagged entries manually from the Supabase Table Editor.

**Remaining limit:** writes now go through validated, rate-limited API routes,
but the database's public insert policies are still in place, so someone could
still call the Supabase REST API directly with the anon key. Closing that gap
(setting `SUPABASE_SERVICE_ROLE_KEY` and removing the public insert policies)
is planned for the database enhancement.

## Before you share this publicly

A few things worth doing before posting this in driver communities:

- **Spam/abuse protection.** Reports, flags, questions, and answers are rate limited per IP in the API routes, and the SQL policies still reject out-of-range values as a second layer. See "Remaining limit" above for what is still open.
- **Moderation.** You can delete bad rows anytime from the Supabase Table Editor (Dashboard > Table Editor) without touching code — this works for `reports`, `qa_questions`, and `qa_answers`.
- **The IRS mileage rate** is `IRS_MILEAGE_RATE` in `lib/constants.js`. Check the current rate each year and update it there (the label in the calculator updates with it).
- **Domain.** A dedicated domain (~$12–15/yr) will do more for trust and shareability in driver groups than the default Vercel subdomain.

## Roadmap ideas (not built yet)

- "Unlock full data by contributing a block" gate, once you have real density
- Weekly email/SMS digest of top-paying blocks in a driver's city
- Auth + saved warehouses/favorites
