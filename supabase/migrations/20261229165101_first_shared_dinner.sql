-- Private beta. Only the database administrator provisions the two verified accounts.
-- No demo identities, partner invitations or personal data are inserted here.
create table public.a2_members (
  user_id uuid primary key references auth.users(id) on delete restrict,
  seat smallint not null unique check (seat in (1,2)),
  display_name text not null check (length(btrim(display_name)) between 1 and 64)
);

-- A restaurant snapshot belongs to the visit. A solo entry creates no public place record.
create table public.a2_visits (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.a2_members(user_id),
  visited_on date not null,
  shared boolean not null default false,
  restaurant text not null check (length(btrim(restaurant)) between 1 and 160),
  area text check (length(area) <= 120),
  cuisine text check (length(cuisine) <= 80),
  dishes text[] not null default '{}'
    check (cardinality(dishes) <= 60 and coalesce(array_ndims(dishes),1) = 1
      and array_position(dishes, null) is null and octet_length(array_to_string(dishes, ',')) <= 8192),
  created_at timestamptz not null default now()
);
create index a2_visits_date on public.a2_visits(visited_on desc, created_at desc);
create index a2_visits_author on public.a2_visits(author_id);

create table public.a2_reviews (
  visit_id uuid not null references public.a2_visits(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.a2_members(user_id),
  stars smallint not null check (stars between 1 and 5),
  note text not null default '' check (length(note) <= 2000),
  would_return boolean,
  created_at timestamptz not null default now(),
  primary key (visit_id,author_id)
);
create index a2_reviews_author on public.a2_reviews(author_id);

alter table public.a2_members enable row level security;
alter table public.a2_visits enable row level security;
alter table public.a2_reviews enable row level security;

revoke all on public.a2_members, public.a2_visits, public.a2_reviews from public, anon, authenticated;
grant select on public.a2_members, public.a2_visits, public.a2_reviews to authenticated;
grant insert (id, visited_on, shared, restaurant, area, cuisine, dishes)
  on public.a2_visits to authenticated;
grant update (visited_on, restaurant, area, cuisine, dishes)
  on public.a2_visits to authenticated;
grant insert (visit_id, stars, note, would_return) on public.a2_reviews to authenticated;
grant update (stars, note, would_return) on public.a2_reviews to authenticated;
grant delete on public.a2_reviews to authenticated;

create policy a2_own_membership on public.a2_members for select to authenticated
  using (user_id = (select auth.uid()));

-- This deployment has exactly two possible seats in a single journal.
-- Membership lookup is itself restricted to the current user.
create policy a2_read_visits on public.a2_visits for select to authenticated
  using (exists (select 1 from public.a2_members)
    and (shared or author_id = (select auth.uid())));
create policy a2_add_visit on public.a2_visits for insert to authenticated
  with check (author_id = (select auth.uid()) and exists (select 1 from public.a2_members));
create policy a2_edit_visit on public.a2_visits for update to authenticated
  using (author_id = (select auth.uid()) and exists (select 1 from public.a2_members))
  with check (author_id = (select auth.uid()) and exists (select 1 from public.a2_members));

-- Parent visibility is evaluated with the caller's grants and visit policies.
create policy a2_read_reviews on public.a2_reviews for select to authenticated
  using (visit_id in (select id from public.a2_visits));
create policy a2_add_review on public.a2_reviews for insert to authenticated
  with check (author_id = (select auth.uid()) and visit_id in (select id from public.a2_visits));
create policy a2_edit_review on public.a2_reviews for update to authenticated
  using (author_id = (select auth.uid()) and visit_id in (select id from public.a2_visits))
  with check (author_id = (select auth.uid()) and visit_id in (select id from public.a2_visits));
create policy a2_remove_review on public.a2_reviews for delete to authenticated
  using (author_id = (select auth.uid()) and visit_id in (select id from public.a2_visits));
