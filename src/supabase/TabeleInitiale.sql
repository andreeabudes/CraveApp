create extension if not exists postgis with schema extensions;

create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  name            text not null,
  role            text not null default 'user' check (role in ('user', 'admin')),
  is_active       boolean not null default true,
  max_price_level int check (max_price_level between 1 and 3),
  radius_km       numeric check (radius_km > 0),
  created_at      timestamptz not null default now()
);

create table public.restaurants (
  id            bigint generated always as identity primary key,
  osm_id        bigint unique,
  name          text not null,
  address       text,
  price_level   int check (price_level between 1 and 3),
  opening_hours jsonb,
  phone         text,
  website       text,
  geom          extensions.geography(Point, 4326) not null,
  avg_rating    numeric(2,1) not null default 0 check (avg_rating between 0 and 5),
  review_count  int not null default 0,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz
);

create table public.reviews (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  restaurant_id bigint not null references public.restaurants (id) on delete cascade,
  rating        int not null check (rating between 1 and 5),
  comment       text,
  status        text not null default 'visible' check (status in ('visible', 'hidden')),
  created_at    timestamptz not null default now(),
  unique (user_id, restaurant_id)
);

create table public.favorites (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  restaurant_id bigint not null references public.restaurants (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, restaurant_id)
);

create table public.proposals (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  name          text not null,
  address       text,
  geom          extensions.geography(Point, 4326) not null,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by   uuid references public.profiles (id) on delete set null,
  restaurant_id bigint references public.restaurants (id) on delete set null,
  created_at    timestamptz not null default now()
);

create table public.drawn_area (
  id     int generated always as identity primary key,
  name   text not null,
  sector int,
  geom   extensions.geography(MultiPolygon, 4326) not null
);

create index drawn_area_geom_idx on public.drawn_area using gist (geom);

-- creeaza automat profilul cand cineva isi face cont
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- recalculeaza avg_rating si review_count la fiecare recenzie
create or replace function public.refresh_restaurant_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rid bigint;
begin
  for rid in
    select distinct x from unnest(array[
      case when tg_op in ('INSERT', 'UPDATE') then new.restaurant_id end,
      case when tg_op in ('UPDATE', 'DELETE') then old.restaurant_id end
    ]) as x
    where x is not null
  loop
    update public.restaurants r
    set avg_rating   = coalesce((select round(avg(rating)::numeric, 1)
                                   from public.reviews
                                  where restaurant_id = rid and status = 'visible'), 0),
        review_count = (select count(*)
                          from public.reviews
                         where restaurant_id = rid and status = 'visible')
    where r.id = rid;
  end loop;
  return null;
end;
$$;

create trigger reviews_refresh_rating
  after insert or update or delete on public.reviews
  for each row execute function public.refresh_restaurant_rating();

-- completeaza updated_at la fiecare modificare a unui restaurant
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger restaurants_set_updated_at
  before update on public.restaurants
  for each row execute function public.set_updated_at();

-- verifica daca utilizatorul curent este admin activ
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  );
$$;


-- row lvl security
alter table public.profiles    enable row level security;
alter table public.restaurants enable row level security;
alter table public.reviews     enable row level security;
alter table public.favorites   enable row level security;
alter table public.proposals   enable row level security;
alter table public.drawn_area  enable row level security;

-- toti utilizatorii vad numele celorlalti (pt recenzii);
-- fiecare isi modifica doar propriul profil + doar coloanele permise mai jos
create policy "profiles: read" on public.profiles
  for select to authenticated using (true);

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- utilizatorul NU isi poate schimba singur role / is_active
revoke update on public.profiles from authenticated;
grant update (name, max_price_level, radius_km) on public.profiles to authenticated;

-- toti vad restaurantele, doar adminul le poate modifica
create policy "restaurants: read" on public.restaurants
  for select to authenticated using (true);

create policy "restaurants: admin insert" on public.restaurants
  for insert to authenticated with check (public.is_admin());

create policy "restaurants: admin update" on public.restaurants
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "restaurants: admin delete" on public.restaurants
  for delete to authenticated using (public.is_admin());

-- toti vad recenziile vizibile; fiecare isi gestioneaza recenziile proprii
create policy "reviews: read" on public.reviews
  for select to authenticated
  using (status = 'visible' or user_id = auth.uid() or public.is_admin());

create policy "reviews: insert own" on public.reviews
  for insert to authenticated with check (user_id = auth.uid());

create policy "reviews: update own" on public.reviews
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "reviews: delete own or admin" on public.reviews
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- fiecare isi vede si isi gestioneaza doar favoritele proprii
create policy "favorites: read own" on public.favorites
  for select to authenticated using (user_id = auth.uid());

create policy "favorites: insert own" on public.favorites
  for insert to authenticated with check (user_id = auth.uid());

create policy "favorites: delete own" on public.favorites
  for delete to authenticated using (user_id = auth.uid());

-- utilizatorul propune doar restaurante noi si isi vede propunerile;
-- adminul le vede pe toate si le aproba / respinge
create policy "proposals: read own or admin" on public.proposals
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "proposals: insert own" on public.proposals
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending'
              and reviewed_by is null and restaurant_id is null);

create policy "proposals: admin update" on public.proposals
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- drawn_area: doar citire (datele se incarca din SQL Editor)
create policy "drawn_area: read" on public.drawn_area