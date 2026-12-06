-- Run this in your Supabase project's SQL Editor (Dashboard > SQL Editor > New query)

create table if not exists reports (
  id text primary key,
  warehouse text not null,
  city text not null,
  block_length numeric not null,
  pay numeric not null,
  day_type text not null,
  surge boolean default false,
  block_type text,
  created_at timestamptz default now()
);

-- Row Level Security: this data is meant to be public (anonymous drivers reading
-- and contributing pay data), so we allow open read + insert, but never update/delete
-- from the client. Moderation, if needed later, happens from the Supabase dashboard
-- directly or a service-role backend job, not from the public anon key.
alter table reports enable row level security;

create policy "Public can read reports"
  on reports for select
  using (true);

create policy "Public can insert reports"
  on reports for insert
  with check (
    char_length(warehouse) between 1 and 30
    and char_length(city) between 1 and 60
    and (block_type is null or char_length(block_type) <= 40)
    and pay > 0 and pay < 1000
    and block_length > 0 and block_length <= 12
  );

create index if not exists reports_city_idx on reports (city);
create index if not exists reports_warehouse_idx on reports (warehouse);
create index if not exists reports_created_at_idx on reports (created_at desc);
