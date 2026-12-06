-- Optional: run this once after schema.sql if you want a few starter rows
-- so the app isn't empty while you're seeding real data manually.
-- Safe to skip entirely, or delete these rows later from the Supabase dashboard.

insert into reports (id, warehouse, city, block_length, pay, day_type, surge, created_at) values
  ('DBX4-0091', 'DBX4', 'Houston, TX', 3, 63, 'Weekend', false, now() - interval '26 hours'),
  ('DAX3-0142', 'DAX3', 'Houston, TX', 4, 95, 'Weekday PM', true, now() - interval '50 hours'),
  ('DHO1-0033', 'DHO1', 'Houston, TX', 2, 44, 'Weekday AM', false, now() - interval '70 hours'),
  ('DBX4-0088', 'DBX4', 'Houston, TX', 4, 76, 'Weekend', false, now() - interval '90 hours'),
  ('DHO1-0029', 'DHO1', 'Houston, TX', 3, 58, 'Weekday PM', false, now() - interval '120 hours'),
  ('DAX3-0139', 'DAX3', 'Houston, TX', 5, 128, 'Holiday', true, now() - interval '160 hours')
on conflict (id) do nothing;
