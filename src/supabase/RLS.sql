-- drawn_area era incomplet in TabeleInitiale.sql
drop policy if exists "drawn_area: read" on public.drawn_area;
create policy "drawn_area: read" on public.drawn_area
  for select to authenticated using (true);

-- index pentru incarcarea rapida a recenziilor unui restaurant
create index if not exists reviews_restaurant_idx on public.reviews (restaurant_id);

-- verificari: RLS activ pe toate tabelele si politicile existente
select tablename, rowsecurity as rls_activ
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'restaurants', 'reviews', 'favorites', 'proposals', 'drawn_area')
order by tablename;

select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
