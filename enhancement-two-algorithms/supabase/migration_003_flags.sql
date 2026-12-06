-- Run this in your Supabase SQL Editor to add community flagging.
-- Lets anyone flag a pay report as wrong/spam so bad data can be spotted
-- and cleaned up, without needing accounts or moderators watching in real time.

create table if not exists report_flags (
  id text primary key,
  report_id text not null references reports(id) on delete cascade,
  created_at timestamptz default now()
);

alter table report_flags enable row level security;

create policy "Public can read flags"
  on report_flags for select
  using (true);

create policy "Public can insert flags"
  on report_flags for insert
  with check (true);

create index if not exists report_flags_report_id_idx on report_flags (report_id);
