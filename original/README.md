# Flex Rates

Community-reported Amazon Flex block pay by warehouse. Drivers log what a block
actually paid (10 seconds), and everyone else can see real rates by station
before deciding whether a block is worth grabbing. Includes a standalone
profit calculator (gas cost, mileage deduction, real $/hr).

Not affiliated with, endorsed by, or sponsored by Amazon.

## Stack

- Next.js 14 (App Router)
- Supabase (Postgres + auto-generated REST API, free tier)
- No auth required for v1 — anonymous public read/insert

## 1. Set up Supabase (5 minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor > New query**, paste the contents of `supabase/schema.sql`, and run it. This creates the `reports` table with public read/insert policies.
3. Optionally run `supabase/seed.sql` the same way to add a handful of sample rows so the app isn't empty on day one.
4. Go to **Project Settings > API** and copy your **Project URL** and **anon public key**.

## 2. Configure the app

```bash
cp .env.local.example .env.local
```

Paste your Supabase URL and anon key into `.env.local`.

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
3. Add the same two environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) in the Vercel project settings.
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
needed). Station coordinates live in `CITY_WAREHOUSES` in `app/page.js`.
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
2. Parses the extracted text against the Amazon Flex "Offers" screen layout (warehouse/program header, time range, duration + pay) using pattern matching in `app/BulkImportView.js`.
3. **Always shows a review table before submitting anything** — every field is editable, and rows can be unchecked. This matters: OCR isn't perfect, and this app's value depends on the data being trustworthy, so nothing gets inserted without a human confirming it first.

Known limitations:
- Works best with clear, uncropped screenshots of the Offers list (matches the format shown in the app as of testing — Amazon can change this layout anytime, which would require updating the parsing patterns).
- Doesn't detect surge/boosted blocks automatically (not visually distinguished in the screenshots this was built against) — check that box manually in the review table if relevant.
- City/warehouse text is normalized against known San Antonio-area cities (`normalizeCity` in `BulkImportView.js`) — extend that function as you add more cities.

## Data quality safeguards

A few layers of protection against duplicate or bad data, especially from bulk uploads:

- **Intra-batch duplicate collapsing** — if the same offer appears twice in one upload (overlapping screenshots), it's merged automatically before you even see it.
- **Cross-checked against recent data** — each parsed row is compared against reports from the same warehouse/city/pay/length submitted in the last few days. Likely duplicates are shown unchecked by default, so including them takes a deliberate choice.
- **Batch size cap** — a single submission is capped at 30 rows (`MAX_BATCH_ROWS` in `BulkImportView.js`). Larger uploads process in multiple smaller submissions instead of one flood.
- **Soft rate limiting** — no more than 2 bulk batches per hour per browser, tracked via localStorage. This is a deterrent for casual mistakes, not real security — someone could clear their browser storage to bypass it.
- **Community flagging** — every entry on Browse rates has a "⚑ Flag" button anyone can use to mark it as wrong or spam. Entries flagged 3+ times get visually deprioritized (dimmed, outlined in red) rather than removed automatically — you still review and delete flagged entries manually from the Supabase Table Editor.

**Honest limit:** none of this stops someone determined enough to bypass the UI entirely and hit the Supabase REST API directly with a script — that requires either user accounts or a server-side rate-limited proxy (e.g. a Supabase Edge Function), neither of which exists yet. These safeguards are sized for "reduce accidental/casual bad data" at your current stage, not "defend against a targeted attacker." Worth revisiting if real abuse shows up.

## Before you share this publicly

A few things worth doing before posting this in driver communities:

- **Spam/abuse protection.** Right now anyone can submit unlimited entries with no rate limiting — this applies to pay reports and the Q&A board alike. Consider adding a lightweight check — e.g., a Supabase Edge Function that rate-limits by IP, or a simple honeypot field — before wide distribution. The SQL policy already rejects wildly out-of-range values (pay over $1,000, block length over 12 hours, questions/answers over 2,000 characters) as a first line of defense.
- **Moderation.** You can delete bad rows anytime from the Supabase Table Editor (Dashboard > Table Editor) without touching code — this works for `reports`, `qa_questions`, and `qa_answers`.
- **The IRS mileage rate is hardcoded** in `app/page.js` (`calc.miles * 0.7`). Double-check the current rate before launch and update it if it's changed.
- **Domain.** A dedicated domain (~$12–15/yr) will do more for trust and shareability in driver groups than the default Vercel subdomain.

## Roadmap ideas (not built yet)

- Map view of warehouses instead of a flat list
- "Unlock full data by contributing a block" gate, once you have real density
- Weekly email/SMS digest of top-paying blocks in a driver's city
- Auth + saved warehouses/favorites
