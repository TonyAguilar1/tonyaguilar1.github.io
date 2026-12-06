-- Run this in your Supabase SQL Editor to add the Wiki and Q&A features
-- to your already-live database. Safe to run once.

-- ── Wiki ──────────────────────────────────────────────────────────────
-- Read-only from the public site for now (no accounts/moderation system
-- yet, so open public editing would be a vandalism risk). You edit content
-- directly from the Supabase Table Editor, or by running SQL updates.
create table if not exists wiki_articles (
  slug text primary key,
  title text not null,
  category text not null,
  content text not null,
  sort_order int default 0,
  updated_at timestamptz default now()
);

alter table wiki_articles enable row level security;

create policy "Public can read wiki articles"
  on wiki_articles for select
  using (true);

-- No public insert/update/delete policy on purpose — edit via the
-- Supabase dashboard (Table Editor) using your own login, not the anon key.

-- ── Q&A board ─────────────────────────────────────────────────────────
-- Fully public and anonymous, same trust model as the pay-data reports:
-- anyone can ask or answer, nobody can edit or delete from the client.
create table if not exists qa_questions (
  id text primary key,
  title text not null,
  body text not null,
  city text,
  created_at timestamptz default now()
);

create table if not exists qa_answers (
  id text primary key,
  question_id text not null references qa_questions(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

alter table qa_questions enable row level security;
alter table qa_answers enable row level security;

create policy "Public can read questions"
  on qa_questions for select
  using (true);

create policy "Public can insert questions"
  on qa_questions for insert
  with check (
    char_length(title) between 3 and 150
    and char_length(body) between 1 and 2000
    and (city is null or char_length(city) <= 60)
  );

create policy "Public can read answers"
  on qa_answers for select
  using (true);

create policy "Public can insert answers"
  on qa_answers for insert
  with check (char_length(body) between 1 and 2000);

create index if not exists qa_answers_question_id_idx on qa_answers (question_id);
create index if not exists qa_questions_created_at_idx on qa_questions (created_at desc);
create index if not exists wiki_articles_category_idx on wiki_articles (category, sort_order);
