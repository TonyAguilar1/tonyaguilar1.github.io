-- Optional but recommended: run this once after migration_002_wiki_qa.sql
-- to populate a starter knowledge base. Edit freely from the Table Editor
-- afterward — this is just a starting point, not something to treat as final.

insert into wiki_articles (slug, title, category, content, sort_order) values

('getting-started', 'Getting started as a new driver', 'Getting Started', 'Before your first block, make sure you have a reliable vehicle with room for packages, a valid driver''s license and insurance, and the Amazon Flex app set up with your banking details confirmed.

Blocks show up on a schedule you check manually, or you can turn on notifications so the app alerts you when new blocks open up near you. New accounts sometimes see fewer available blocks at first while the app builds a sense of your reliability — this is normal and tends to improve after your first several completed blocks.

Show up a few minutes early to your first pickup. Stations can be busy, and figuring out where to park and check in takes a bit longer the first time.', 1),

('understanding-blocks', 'Understanding block types and pay', 'Getting Started', 'Not all blocks pay the same, and the type matters as much as the length. A few common types you''ll see:

Standard Amazon.com blocks are general package delivery — the most common type, usually with a set number of stops.

Sub Same-Day blocks tend to have tighter delivery windows and can involve more stops per hour, which changes what a "good" hourly rate actually looks like.

Amazon Fresh and Whole Foods blocks involve grocery delivery, which usually means fewer total stops but more careful handling (cold items, fragile goods).

Surge or boosted blocks pay above the normal rate, usually during high-demand periods like holidays or bad weather. These are worth grabbing when you see them, but double-check the block length matches what you expect — surge pay sometimes comes with a longer or shorter block than usual.

The block pay Amazon shows you is not your real hourly rate. Gas, mileage, and time between stops all eat into it — that''s exactly what the profit calculator on this site is for.', 2),

('grabbing-good-blocks', 'Tips for finding better-paying blocks', 'Maximizing Earnings', 'A few patterns experienced drivers tend to notice:

Weekend and holiday blocks generally pay more than weekday blocks, since demand is higher and fewer drivers are available.

Blocks posted last-minute, especially same-day, sometimes pay more because a station needs to fill a gap quickly.

Checking the app frequently around common posting times (early morning and mid-afternoon are common windows) tends to catch better blocks before they''re grabbed by other drivers.

Use the pay board on this site to see what a specific station has actually been paying recently before you commit to a block there — a station that looks appealing on paper isn''t always worth it once you factor in real drive time and traffic.

Beyond that, this is exactly why the community pay data exists — the more drivers who log real blocks, the more useful these patterns become for everyone.', 3),

('taxes-and-mileage', 'Taxes, mileage, and what to track', 'Taxes & Money', 'As a Flex driver, you''re an independent contractor, not an employee. That means no taxes are withheld from your pay automatically, and you''re responsible for reporting this income yourself.

The single biggest thing to track is your mileage. The IRS lets you deduct a set amount per mile driven for work, which can meaningfully lower what you owe. Track every mile driven for a block — from leaving home to pick up, all the stops, and back — not just the miles between the first and last delivery.

Keep a simple running log: date, block, starting and ending mileage (or an estimate), and the block pay. A phone note or spreadsheet works fine. The profit calculator on this site will estimate the deduction for a single block, but keeping your own running total across the year matters more for actually filing.

If you expect to owe more than a small amount in taxes for the year, look into quarterly estimated tax payments — paying the IRS in chunks through the year instead of all at once in April can help avoid a penalty. This isn''t tax advice specific to your situation; a tax professional familiar with 1099 income can help you figure out what you actually owe.', 4),

('safety-basics', 'Safety basics', 'Safety & Support', 'A few habits that make the job safer and smoother:

Never rush a delivery in a way that compromises safe driving — a slightly late delivery is a much smaller problem than an accident.

Keep your phone mounted and use voice navigation rather than looking down at the screen while driving.

If a delivery location feels unsafe (a poorly lit area, a dog off-leash, anything that gives you pause), trust that instinct — most areas have a way to report a delivery issue through the app rather than forcing the drop-off.

Keep a basic emergency kit in your vehicle: phone charger, flashlight, water, and a first aid kit are all worth having.

If you''re ever unsure whether something you''re experiencing is normal, this Q&A board is a good place to ask other drivers who''ve likely seen the same thing.', 5);
