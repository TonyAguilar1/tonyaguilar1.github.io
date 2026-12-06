-- Run this in your Supabase SQL Editor to update your ALREADY LIVE database
-- with the new block_type column and relaxed validation.
-- Safe to run once; won't break existing data.

alter table reports add column if not exists block_type text;

-- Replace the old insert policy with the updated version (longer warehouse
-- names allowed for "Other" entries, plus a length check on block_type).
drop policy if exists "Public can insert reports" on reports;

create policy "Public can insert reports"
  on reports for insert
  with check (
    char_length(warehouse) between 1 and 30
    and char_length(city) between 1 and 60
    and (block_type is null or char_length(block_type) <= 40)
    and pay > 0 and pay < 1000
    and block_length > 0 and block_length <= 12
  );
