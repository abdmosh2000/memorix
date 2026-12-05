-- The Stripe webhook and opening-day email run as service_role.
-- Newer Supabase projects don't grant table privileges to service_role
-- automatically, so grant them explicitly. RLS is bypassed for this role;
-- table privileges are not.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.events   to service_role;
grant select, insert, update, delete on public.letters  to service_role;
grant select, insert, update, delete on public.payments to service_role;
