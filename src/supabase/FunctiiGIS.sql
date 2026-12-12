-- 1. Index spatial PostGIS pe restaurante (pentru cautarea rapida pe raza)
create index if not exists restaurants_geom_idx
  on public.restaurants using gist (geom);

-- 2. Permite citirea restaurantelor si fara login Supabase (temporar, cat api.js folosește login local)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'restaurants' and policyname = 'restaurants: anon read'
  ) then
    create policy "restaurants: anon read" on public.restaurants
      for select to anon using (true);
  end if;
end $$;

-- 3. RPC care returneaza toate restaurantele ca GeoJSON (evita limita de 1000 rsnduri din PostgREST)
create or replace function public.get_restaurants_geojson()
returns jsonb
language sql
stable
set search_path = public, extensions
as $$
  select jsonb_build_object(
    'type', 'FeatureCollection',
    'features', coalesce(jsonb_agg(
      jsonb_build_object(
        'type', 'Feature',
        'geometry', st_asgeojson(geom)::jsonb,
        'properties', jsonb_build_object(
          'id', id,
          'osm_id', osm_id,
          'name', name,
          'address', address,
          'cuisine', cuisine,
          'price_level', price_level,
          'opening_hours', opening_hours::text,
          'phone', phone,
          'website', website,
          'avg_rating', avg_rating,
          'review_count', review_count
        )
      )
    ), '[]'::jsonb)
  )
  from public.restaurants;
$$;

-- 4. RPC PostGIS pentru cautarea pe raza (returnează ID-urile si distanta in metri)
create or replace function public.restaurants_within_radius(
  user_lat double precision,
  user_lng double precision,
  radius_km double precision
)
returns table (
  id bigint,
  distance_m double precision
)
language sql
stable
set search_path = public, extensions
as $$
  select
    r.id,
    round(st_distance(
      r.geom,
      st_setsrid(st_makepoint(user_lng, user_lat), 4326)::geography
    )::numeric, 0)::double precision as distance_m
  from public.restaurants r
  where st_dwithin(
    r.geom,
    st_setsrid(st_makepoint(user_lng, user_lat), 4326)::geography,
    radius_km * 1000
  )
  order by distance_m asc;
$$;

-- Verificare rapida
select count(*) as total_restaurante from public.restaurants;

--permisiuni scriere tabela restaurants