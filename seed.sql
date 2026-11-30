-- FIRST TIME ONLY. Run once after supabase.sql. Change the two values marked below first.
insert into admins (email) values ('asherdz27@gmail.com') on conflict do nothing;                       -- <- your admin email
insert into secrets (key, value) values ('viewer_passcode', 'REVIVE2026') on conflict (key) do nothing;  -- <- viewer passcode
insert into event (id, data) values (1, '{"title":"REVIVE 2026","date":"2026-12-03","venue":"Mount Zion Fellowship","startMin":540,"hours":12}') on conflict (id) do nothing;
