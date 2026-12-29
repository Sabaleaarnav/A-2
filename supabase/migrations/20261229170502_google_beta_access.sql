-- Only the database administrator sets the two addresses. Do not expose this schema.
create schema a2_private;
revoke all on schema a2_private from public, anon, authenticated;
grant usage on schema a2_private to authenticated, supabase_auth_admin;
create table a2_private.google_guests (
  seat smallint primary key check (seat in (1,2)),
  address text unique not null check (address = lower(btrim(address)) and position('@' in address)>1)
);
alter table a2_private.google_guests enable row level security;
revoke all on a2_private.google_guests from public, anon, authenticated;
grant select on a2_private.google_guests to supabase_auth_admin;
create policy a2_signup_lookup on a2_private.google_guests for select to supabase_auth_admin using (true);

-- Configure as the Before User Created hook. Neither the hook nor a client-side
-- email comparison can grant journal access. Only verified Google identities can.
create function public.a2_before_signup(event jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when event #>> '{user,app_metadata,provider}' = 'google'
    and exists (select 1 from a2_private.google_guests g
                where g.address = lower(event #>> '{user,email}'))
    then '{}'::jsonb
    else '{"error":{"http_code":403,"message":"This journal is invite only."}}'::jsonb end;
$$;
revoke execute on function public.a2_before_signup(jsonb) from public, anon, authenticated;
grant execute on function public.a2_before_signup(jsonb) to supabase_auth_admin;

-- A parameterless, non-API lookup is the only elevated operation. It can only
-- return the current caller's seat. The caller cannot read Auth or guest rows.
create function a2_private.current_seat() returns smallint
language sql stable security definer set search_path = '' as $$
  select g.seat
  from auth.users u
  join auth.identities i on i.user_id = u.id and i.provider = 'google'
  join a2_private.google_guests g on g.address = lower(u.email)
  where auth.uid() is not null and u.id = auth.uid()
    and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
    and not coalesce(u.is_anonymous, false)
    and lower(i.identity_data->>'email') = g.address
    and i.identity_data->>'email_verified' = 'true'
    and auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb
  limit 1;
$$;
revoke execute on function a2_private.current_seat() from public, anon, authenticated;
grant execute on function a2_private.current_seat() to authenticated;

alter table public.a2_members alter column user_id set default auth.uid();
alter table public.a2_members alter column seat set default a2_private.current_seat();
grant insert (display_name) on public.a2_members to authenticated;
create policy a2_claim_own_seat on public.a2_members for insert to authenticated
  with check (user_id = (select auth.uid()) and seat = (select a2_private.current_seat()));
alter policy a2_own_membership on public.a2_members
  using (user_id = (select auth.uid()) and seat = (select a2_private.current_seat()));
