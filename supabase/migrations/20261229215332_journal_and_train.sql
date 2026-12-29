-- Additive changes preserve all existing visits and ratings.
alter table public.a2_visits
  add column latitude double precision check(latitude between -90 and 90),
  add column longitude double precision check(longitude between -180 and 180),
  add constraint a2_coordinates check ((latitude is null) = (longitude is null));
grant insert(latitude,longitude),update(latitude,longitude) on public.a2_visits to authenticated;
alter table public.a2_reviews add column votes smallint[] not null default '{}'
  check (cardinality(votes)<=60 and votes <@ array[-1,0,1]::smallint[]);
grant insert(votes),update(votes) on public.a2_reviews to authenticated;

-- Separate public-to-the-pair fields from private training history.
create table public.a2_profiles(
  user_id uuid primary key references public.a2_members(user_id) default auth.uid(),
  seat smallint not null unique check(seat in(1,2)) default a2_private.current_seat(),
  nickname text not null check(length(btrim(nickname)) between 1 and 64),
  shared_dates date[]
);
create table public.a2_training(
  user_id uuid primary key references public.a2_members(user_id) default auth.uid(),
  revision uuid not null default gen_random_uuid(),
  journal jsonb not null check(jsonb_typeof(journal)='object' and octet_length(journal::text)<8000000),
  shared_dates date[]
);
create table public.a2_suggestions(
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.a2_members(user_id),
  restaurant text not null check(length(btrim(restaurant)) between 1 and 160),
  area text not null default '' check(length(area)<=120),
  cuisine text not null default '' check(length(cuisine)<=80),
  note text not null default '' check(length(note)<=500),
  latitude double precision check(latitude between -90 and 90),
  longitude double precision check(longitude between -180 and 180),
  check((latitude is null)=(longitude is null)),
  created_at timestamptz not null default now()
);
create unique index a2_one_suggestion on public.a2_suggestions(author_id,lower(btrim(restaurant)),lower(btrim(area)));
create table public.a2_photos(
  id uuid primary key,
  visit_id uuid not null references public.a2_visits(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.a2_members(user_id),
  created_at timestamptz not null default now()
);
create index a2_photos_visit on public.a2_photos(visit_id);
create index a2_photos_author on public.a2_photos(author_id);
alter table public.a2_profiles enable row level security;
alter table public.a2_training enable row level security;
alter table public.a2_suggestions enable row level security;
alter table public.a2_photos enable row level security;
revoke all on public.a2_profiles, public.a2_training, public.a2_suggestions, public.a2_photos from public,anon,authenticated;
grant select, insert(nickname), update(nickname,shared_dates) on public.a2_profiles to authenticated;
grant select, insert(journal,revision,shared_dates), update(journal,revision,shared_dates) on public.a2_training to authenticated;
grant select, insert(id,restaurant,area,cuisine,note,latitude,longitude), update(note,latitude,longitude), delete on public.a2_suggestions to authenticated;
grant select, insert(id,visit_id), delete on public.a2_photos to authenticated;

create policy a2_profiles_read on public.a2_profiles for select to authenticated using(exists(select 1 from public.a2_members));
create policy a2_profiles_create on public.a2_profiles for insert to authenticated with check(user_id=(select auth.uid()) and seat=(select a2_private.current_seat()));
create policy a2_profiles_update on public.a2_profiles for update to authenticated using(user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat()))) with check (user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_training_read on public.a2_training for select to authenticated using(user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_training_create on public.a2_training for insert to authenticated with check(user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_training_update on public.a2_training for update to authenticated using(user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat()))) with check (user_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_suggest_read on public.a2_suggestions for select to authenticated using(exists(select 1 from public.a2_members));
create policy a2_suggest_create on public.a2_suggestions for insert to authenticated with check(author_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_suggest_update on public.a2_suggestions for update to authenticated using(author_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat()))) with check (author_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_suggest_delete on public.a2_suggestions for delete to authenticated using(author_id = (select auth.uid()) and exists(select 1 from public.a2_members m where m.user_id = (select auth.uid()) and m.seat = (select a2_private.current_seat())));
create policy a2_photo_read on public.a2_photos for select to authenticated using(visit_id in(select id from public.a2_visits));
create policy a2_photo_create on public.a2_photos for insert to authenticated with check(author_id=(select auth.uid()) and visit_id in(select id from public.a2_visits));
create policy a2_photo_delete on public.a2_photos for delete to authenticated using(author_id=(select auth.uid()) and visit_id in(select id from public.a2_visits));

-- Keep the dates and the private log synchronized using only caller privileges.
create function a2_private.publish_dates() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  update public.a2_profiles set shared_dates=new.shared_dates
   where user_id=(select auth.uid()) and new.user_id=(select auth.uid()) and shared_dates is distinct from new.shared_dates;
  return new;
end;
$$;
revoke execute on function a2_private.publish_dates() from public,anon,authenticated;
create trigger a2_publish_dates after insert or update of shared_dates on public.a2_training
for each row execute function a2_private.publish_dates();

-- Path is visit UUID / contributor UUID / photo UUID.jpg. No public URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('a2-memories','a2-memories',false,5242880,array['image/jpeg']);
create policy a2_media_view on storage.objects for select to authenticated using(
 bucket_id='a2-memories' and split_part(name,'/',1) in (select id::text from public.a2_visits));
create policy a2_media_upload on storage.objects for insert to authenticated with check(
 bucket_id='a2-memories' and split_part(name,'/',1) in (select id::text from public.a2_visits)
 and split_part(name,'/',2)=(select auth.uid())::text and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}[.]jpg$');
create policy a2_media_remove on storage.objects for delete to authenticated using(
 bucket_id='a2-memories' and split_part(name,'/',1) in (select id::text from public.a2_visits)
 and split_part(name,'/',2)=(select auth.uid())::text);
