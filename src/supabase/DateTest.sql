-- Contul admin si 3 utilizatori
update public.profiles
set role = 'admin', name = 'Admin Crave'
where id = (select id from auth.users where email = 'admin@crave.test');

update public.profiles
set name = 'Teodora', max_price_level = 2, radius_km = 2
where id = (select id from auth.users where email = 'teodora@crave.test');

update public.profiles
set name = 'Andreea', max_price_level = 3, radius_km = 5
where id = (select id from auth.users where email = 'andreea@crave.test');

update public.profiles
set name = 'Ioana'
where id = (select id from auth.users where email = 'ioana@crave.test');

-- Restaurante de test
-- opening_hours: zi -> [ora deschidere, ora inchidere]
insert into public.restaurants (name, address, price_level, opening_hours, geom) values
  ('Test Bistro Universitate', 'Bd. Regina Elisabeta 1', 2,
   '{"mon":["10:00","22:00"],"tue":["10:00","22:00"],"wed":["10:00","22:00"],"thu":["10:00","22:00"],"fri":["10:00","23:00"],"sat":["12:00","23:00"],"sun":["12:00","21:00"]}',
   'SRID=4326;POINT(26.1009 44.4352)'),
  ('Test Pizzeria Centrul Vechi', 'Str. Lipscani 20', 1,
   '{"mon":["11:00","23:00"],"tue":["11:00","23:00"],"wed":["11:00","23:00"],"thu":["11:00","23:00"],"fri":["11:00","01:00"],"sat":["11:00","01:00"],"sun":["11:00","23:00"]}',
   'SRID=4326;POINT(26.1001 44.4310)'),
  ('Test Fine Dining Romana', 'Piata Romana 5', 3,
   '{"tue":["18:00","23:00"],"wed":["18:00","23:00"],"thu":["18:00","23:00"],"fri":["18:00","00:00"],"sat":["18:00","00:00"]}',
   'SRID=4326;POINT(26.0966 44.4466)'),
  ('Test Burger Unirii', 'Bd. Unirii 10', 1,
   '{"mon":["10:00","22:00"],"tue":["10:00","22:00"],"wed":["10:00","22:00"],"thu":["10:00","22:00"],"fri":["10:00","22:00"],"sat":["10:00","22:00"],"sun":["10:00","22:00"]}',
   'SRID=4326;POINT(26.1040 44.4268)'),
  ('Test Cafe Cismigiu', 'Bd. Schitu Magureanu 2', 2,
   '{"mon":["08:00","20:00"],"tue":["08:00","20:00"],"wed":["08:00","20:00"],"thu":["08:00","20:00"],"fri":["08:00","20:00"]}',
   'SRID=4326;POINT(26.0905 44.4362)'),
  ('Test Restaurant Floreasca', 'Calea Floreasca 50', 3,
   '{"mon":["12:00","23:00"],"tue":["12:00","23:00"],"wed":["12:00","23:00"],"thu":["12:00","23:00"],"fri":["12:00","00:00"],"sat":["12:00","00:00"],"sun":["12:00","22:00"]}',
   'SRID=4326;POINT(26.1062 44.4625)'),
  ('Test Shaorma Obor', 'Sos. Mosilor 200', 1,
   '{"mon":["09:00","03:00"],"tue":["09:00","03:00"],"wed":["09:00","03:00"],"thu":["09:00","03:00"],"fri":["09:00","03:00"],"sat":["09:00","03:00"],"sun":["09:00","03:00"]}',
   'SRID=4326;POINT(26.1255 44.4500)'),
  ('Test Trattoria Herastrau', 'Sos. Nordului 7', 3,
   '{"wed":["13:00","23:00"],"thu":["13:00","23:00"],"fri":["13:00","00:00"],"sat":["13:00","00:00"],"sun":["13:00","22:00"]}',
   'SRID=4326;POINT(26.0870 44.4710)');

-- Recenzii (avg_rating si review_count se actualizeaza automat)
insert into public.reviews (user_id, restaurant_id, rating, comment)
select u.id, r.id, v.rating, v.comment
from (values
  ('teodora@crave.test', 'Test Bistro Universitate',    5, 'Foarte bun, revin sigur.'),
  ('andreea@crave.test', 'Test Bistro Universitate',    4, 'Bun, dar aglomerat.'),
  ('ioana@crave.test',   'Test Bistro Universitate',    5, 'Cel mai bun din zona.'),
  ('teodora@crave.test', 'Test Pizzeria Centrul Vechi', 4, 'Pizza buna si ieftina.'),
  ('ioana@crave.test',   'Test Pizzeria Centrul Vechi', 3, 'OK.'),
  ('andreea@crave.test', 'Test Fine Dining Romana',     5, 'Exceptional.'),
  ('ioana@crave.test',   'Test Burger Unirii',          2, 'Am asteptat mult.'),
  ('andreea@crave.test', 'Test Restaurant Floreasca',   4, 'Mancare buna, preturi mari.'),
  ('teodora@crave.test', 'Test Shaorma Obor',           4, 'Perfect dupa miezul noptii.')
) as v(email, restaurant, rating, comment)
join auth.users u on u.email = v.email
join public.restaurants r on r.name = v.restaurant;

-- Favorite
insert into public.favorites (user_id, restaurant_id)
select u.id, r.id
from (values
  ('teodora@crave.test', 'Test Bistro Universitate'),
  ('teodora@crave.test', 'Test Shaorma Obor'),
  ('andreea@crave.test', 'Test Fine Dining Romana'),
  ('ioana@crave.test',   'Test Pizzeria Centrul Vechi')
) as v(email, restaurant)
join auth.users u on u.email = v.email
join public.restaurants r on r.name = v.restaurant;

-- Propuneri: una in asteptare, una respinsa
insert into public.proposals (user_id, name, address, geom)
select id, 'Test Propunere Dorobanti', 'Calea Dorobantilor 100', 'SRID=4326;POINT(26.0990 44.4560)'
from auth.users where email = 'ioana@crave.test';

insert into public.proposals (user_id, name, address, geom, status, reviewed_by)
select u.id, 'Test Propunere Titan', 'Bd. Liviu Rebreanu 10', 'SRID=4326;POINT(26.1660 44.4200)',
       'rejected', (select id from auth.users where email = 'admin@crave.test')
from auth.users u where u.email = 'andreea@crave.test';

-- Verificare rapida
select name, avg_rating, review_count from public.restaurants order by avg_rating desc;
