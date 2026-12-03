-- One Club · base de datos (Supabase / Postgres)
-- Pegar entero en Supabase → SQL Editor → Run. Se puede correr más de una vez sin romper nada.
--
-- Tablas:
--   profiles  datos de cada cliente con cuenta (nombre, DNI, teléfono, si acepta promos)
--   orders    todos los pedidos: de la web, de WhatsApp/Instagram o cargados a mano en el panel
--   catalog   el catálogo completo (productos, precios, ajustes) que lee la tienda
--   admins    quiénes pueden entrar al panel del vendedor
--
-- Las contraseñas NO se guardan acá: las maneja Supabase Auth, encriptadas (bcrypt).
-- Nadie, ni el dueño, puede verlas. Si alguien se la olvida, la recupera por mail.

-- ───────────── tablas ─────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  nombre        text not null default '',
  apellido      text not null default '',
  dni           text,
  telefono      text,
  ciudad        text,
  acepta_promos boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.catalog (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table if not exists public.orders (
  id            bigint generated always as identity primary key,
  code          text not null unique,
  user_id       uuid references auth.users (id) on delete set null,
  nombre        text not null default '',
  email         text,
  telefono      text,
  dni           text,
  acepta_promos boolean not null default false,
  items         jsonb not null,             -- [{id, name, cat, opts[], qty, price}]
  total_usd     numeric(12,2) not null,
  dolar         numeric(12,2),              -- cotización usada al momento del pedido
  entrega       text,
  direccion     text,
  pago          text,
  canal         text not null default 'web' check (canal in ('web','whatsapp','instagram','local','otro')),
  estado        text not null default 'pendiente' check (estado in ('pendiente','confirmado','entregado','cancelado')),
  notas         text,
  created_at    timestamptz not null default now()
);
alter table public.orders add column if not exists envio_usd numeric(12,2) not null default 0;
alter table public.orders add column if not exists provincia text;
create index if not exists orders_user_idx    on public.orders (user_id);
create index if not exists orders_email_idx   on public.orders (lower(email));
create index if not exists orders_created_idx on public.orders (created_at desc);

-- ───────────── helpers ─────────────
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Al registrarse, se crea su perfil con los datos del formulario.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, nombre, apellido, dni, telefono, ciudad, acepta_promos)
  values (new.id, new.email,
          left(coalesce(m->>'nombre', ''), 80), left(coalesce(m->>'apellido', ''), 80),
          left(m->>'dni', 20), left(m->>'telefono', 40), left(m->>'ciudad', 80),
          coalesce((m->>'acepta_promos')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un cliente no puede cambiarse el email del perfil a mano (sale de su cuenta).
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() then new.email := old.email; new.id := old.id; new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ───────────── seguridad (Row Level Security) ─────────────
alter table public.profiles enable row level security;
alter table public.admins   enable row level security;
alter table public.catalog  enable row level security;
alter table public.orders   enable row level security;

drop policy if exists "perfil propio o admin: ver"    on public.profiles;
drop policy if exists "perfil propio o admin: editar" on public.profiles;
drop policy if exists "perfil propio: crear"          on public.profiles;
create policy "perfil propio: crear" on public.profiles for insert with check (id = auth.uid());
create policy "perfil propio o admin: ver"    on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "perfil propio o admin: editar" on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists "admin: verse a sí mismo" on public.admins;
create policy "admin: verse a sí mismo" on public.admins for select using (user_id = auth.uid());
-- Sin políticas de escritura: los admins se agregan solo desde el SQL Editor.

drop policy if exists "catálogo: todos lo leen"      on public.catalog;
drop policy if exists "catálogo: solo admin escribe" on public.catalog;
create policy "catálogo: todos lo leen"      on public.catalog for select using (true);
create policy "catálogo: solo admin escribe" on public.catalog for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "pedidos: propios o admin"   on public.orders;
drop policy if exists "pedidos: admin carga"       on public.orders;
drop policy if exists "pedidos: admin edita"       on public.orders;
drop policy if exists "pedidos: admin borra"       on public.orders;
create policy "pedidos: propios o admin" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "pedidos: admin carga"     on public.orders for insert with check (public.is_admin());
create policy "pedidos: admin edita"     on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "pedidos: admin borra"     on public.orders for delete using (public.is_admin());
-- Los clientes crean pedidos solo con crear_pedido(), que recalcula los precios en el servidor.

-- ───────── permisos de tablas ─────────
-- Los proyectos nuevos de Supabase no dan acceso a las tablas automáticamente.
-- Esto habilita el acceso; quién ve qué fila lo siguen decidiendo las reglas RLS de arriba.
grant usage on schema public to anon, authenticated;
grant select on public.catalog to anon, authenticated;
grant insert, update, delete on public.catalog to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ───────────── stock por variante ─────────────
-- Una fila por combinación (ej. producto 'ip18p', variante '256 GB|Grafito').
-- Un producto SIN filas no lleva control de stock (se vende mientras esté "con stock" en el catálogo).
create table if not exists public.inventario (
  producto   text not null,
  variante   text not null default '',
  cantidad   int  not null default 0 check (cantidad >= 0),
  updated_at timestamptz not null default now(),
  primary key (producto, variante)
);
alter table public.inventario enable row level security;
drop policy if exists "stock: todos lo ven"   on public.inventario;
drop policy if exists "stock: admin lo edita" on public.inventario;
create policy "stock: todos lo ven"   on public.inventario for select using (true);
create policy "stock: admin lo edita" on public.inventario for all using (public.is_admin()) with check (public.is_admin());
grant select on public.inventario to anon, authenticated;
grant insert, update, delete on public.inventario to authenticated;

-- Suma (signo +1) o resta (signo -1) las unidades de un pedido.
create or replace function public.mover_stock(p_items jsonb, signo int) returns void
language plpgsql security definer set search_path = public as $$
declare it jsonb; v text;
begin
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    select coalesce(string_agg(x, '|' order by n), '') into v from jsonb_array_elements_text(coalesce(it->'opts', '[]'::jsonb)) with ordinality as t(x, n);
    update public.inventario set cantidad = greatest(0, cantidad + signo * coalesce((it->>'qty')::int, 1)), updated_at = now()
    where producto = it->>'id' and variante = v;
  end loop;
end $$;
revoke all on function public.mover_stock(jsonb, int) from public, anon, authenticated;

create or replace function public.orders_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.estado <> 'cancelado' then perform public.mover_stock(new.items, -1); end if;
  elsif tg_op = 'UPDATE' then
    if old.estado <> 'cancelado' and new.estado = 'cancelado' then perform public.mover_stock(old.items, 1);
    elsif old.estado = 'cancelado' and new.estado <> 'cancelado' then perform public.mover_stock(new.items, -1); end if;
  elsif tg_op = 'DELETE' then
    if old.estado <> 'cancelado' then perform public.mover_stock(old.items, 1); end if;
    return old;
  end if;
  return new;
end $$;
drop trigger if exists orders_stock on public.orders;
create trigger orders_stock after insert or update of estado or delete on public.orders
  for each row execute function public.orders_stock();

-- ───────────── funciones que llama la web ─────────────

-- Crea un pedido desde el checkout. Precios, stock y envío salen de la base, no del navegador.
drop function if exists public.crear_pedido(jsonb, jsonb, text, text, text, numeric);
create or replace function public.crear_pedido(
  p_items jsonb, p_contacto jsonb, p_entrega text, p_direccion text, p_pago text, p_dolar numeric default null, p_provincia text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat jsonb; it jsonb; p jsonb; o jsonb; v jsonb; sel jsonb; chosen jsonb;
  qty int; price numeric; total numeric := 0; lines jsonb := '[]'::jsonb;
  uid uuid := auth.uid(); prof public.profiles; new_code text;
  c_nombre text; c_email text; c_tel text; c_dni text; c_promos boolean;
  vkey text; disp int; envio numeric := 0; free numeric;
begin
  select data into cat from public.catalog where id = 1;
  if cat is null then raise exception 'El catálogo todavía no está publicado'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'El pedido está vacío';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    p := null;
    select x into p from jsonb_array_elements(cat->'products') x where x->>'id' = it->>'id' limit 1;
    if p is null then raise exception 'Ese producto ya no está disponible'; end if;
    if p->>'stock' = 'false' then raise exception '% está sin stock', p->>'name'; end if;
    qty := greatest(1, least(10, coalesce((it->>'qty')::int, 1)));
    price := coalesce((p->>'price')::numeric, 0);
    sel := case when jsonb_typeof(it->'opts') = 'array' then it->'opts' else '[]'::jsonb end;
    chosen := '[]'::jsonb;
    for o in select * from jsonb_array_elements(coalesce(p->'options', '[]'::jsonb)) loop
      v := null;
      select x into v from jsonb_array_elements(o->'values') x where sel ? (x->>'label') limit 1;
      if v is null then v := o->'values'->0; end if;
      price := price + coalesce((v->>'delta')::numeric, 0);
      chosen := chosen || jsonb_build_array(v->>'label');
    end loop;
    -- stock por variante (solo si el producto tiene control de stock)
    if exists (select 1 from public.inventario where producto = p->>'id') then
      select coalesce(string_agg(x, '|' order by n), '') into vkey from jsonb_array_elements_text(chosen) with ordinality as t(x, n);
      disp := null;
      select cantidad into disp from public.inventario where producto = p->>'id' and variante = vkey for update;
      if coalesce(disp, 0) < qty then
        raise exception '%', case when coalesce(disp, 0) = 0 then format('%s (%s) se quedó sin stock', p->>'name', replace(vkey, '|', ', '))
                                  else format('De %s (%s) quedan %s', p->>'name', replace(vkey, '|', ', '), disp) end;
      end if;
    end if;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'id', p->>'id', 'name', p->>'name', 'cat', p->>'cat', 'opts', chosen, 'qty', qty, 'price', price));
    total := total + price * qty;
  end loop;

  c_nombre := left(trim(coalesce(p_contacto->>'nombre', '')), 120);
  c_email  := lower(left(trim(coalesce(p_contacto->>'email', '')), 160));
  c_tel    := left(trim(coalesce(p_contacto->>'telefono', '')), 40);
  c_dni    := nullif(left(trim(coalesce(p_contacto->>'dni', '')), 20), '');
  c_promos := coalesce((p_contacto->>'acepta_promos')::boolean, false);

  if uid is not null then
    select * into prof from public.profiles where id = uid;
    if found then
      c_nombre := coalesce(nullif(c_nombre, ''), trim(prof.nombre || ' ' || prof.apellido));
      c_email  := coalesce(nullif(c_email, ''), prof.email);
      c_tel    := coalesce(nullif(c_tel, ''), prof.telefono);
      c_dni    := coalesce(c_dni, prof.dni);
      c_promos := c_promos or prof.acepta_promos;
    end if;
  end if;
  if c_nombre = '' or (c_email = '' and c_tel = '') then raise exception 'Faltan nombre y un mail o teléfono'; end if;

  -- freno simple contra spam: hasta 5 pedidos por hora por mail
  if c_email <> '' and (select count(*) from public.orders where lower(email) = c_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Recibimos muchos pedidos seguidos con este mail. Escribinos por WhatsApp.';
  end if;

  -- envío según provincia (tabla editable en el panel) y envío gratis desde cierto monto
  if p_entrega = 'Envío a domicilio' then
    free := coalesce((cat->'config'->>'freeShippingUSD')::numeric, 0);
    if free > 0 and total >= free then envio := 0;
    else envio := coalesce((cat->'config'->'envios'->'provincias'->>coalesce(p_provincia, ''))::numeric, (cat->'config'->'envios'->>'resto')::numeric, 0);
    end if;
  end if;

  loop
    new_code := 'OC-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    exit when not exists (select 1 from public.orders where code = new_code);
  end loop;

  insert into public.orders (code, user_id, nombre, email, telefono, dni, acepta_promos, items, total_usd, envio_usd, provincia, dolar, entrega, direccion, pago, canal)
  values (new_code, uid, c_nombre, nullif(c_email, ''), nullif(c_tel, ''), c_dni, c_promos, lines, total + envio, envio, left(p_provincia, 60),
          p_dolar, left(p_entrega, 60), left(p_direccion, 240), left(p_pago, 60), 'web');

  return jsonb_build_object('code', new_code, 'total', total + envio, 'envio', envio, 'items', lines);
end $$;

-- Al iniciar sesión: los pedidos hechos como invitado con el mismo mail pasan a su cuenta.
-- (Supabase solo da sesión a mails confirmados, así que nadie se apropia de pedidos ajenos.)
create or replace function public.vincular_pedidos() returns int
language plpgsql security definer set search_path = public as $$
declare n int; mail text := lower(coalesce(auth.jwt()->>'email', ''));
begin
  if auth.uid() is null or mail = '' then return 0; end if;
  -- Solo con el mail confirmado: si no, alguien podría registrarse con un mail ajeno y ver esos pedidos.
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then return 0; end if;
  update public.orders set user_id = auth.uid() where user_id is null and lower(email) = mail;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.crear_pedido(jsonb, jsonb, text, text, text, numeric, text) from public;
grant execute on function public.crear_pedido(jsonb, jsonb, text, text, text, numeric, text) to anon, authenticated;
revoke all on function public.vincular_pedidos() from public;
grant execute on function public.vincular_pedidos() to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ───────────── fotos de productos (Storage) ─────────────
insert into storage.buckets (id, name, public) values ('productos', 'productos', true)
on conflict (id) do nothing;
drop policy if exists "fotos: todos las ven"     on storage.objects;
drop policy if exists "fotos: admin sube"        on storage.objects;
drop policy if exists "fotos: admin reemplaza"   on storage.objects;
drop policy if exists "fotos: admin borra"       on storage.objects;
create policy "fotos: todos las ven"   on storage.objects for select using (bucket_id = 'productos');
create policy "fotos: admin sube"      on storage.objects for insert with check (bucket_id = 'productos' and public.is_admin());
create policy "fotos: admin reemplaza" on storage.objects for update using (bucket_id = 'productos' and public.is_admin());
create policy "fotos: admin borra"     on storage.objects for delete using (bucket_id = 'productos' and public.is_admin());

-- ───────────── botón de arrepentimiento ─────────────
create table if not exists public.arrepentimientos (
  code       text primary key,
  pedido     text not null,
  nombre     text not null,
  dni        text,
  email      text,
  telefono   text,
  recibido   date,
  comentario text,
  estado     text not null default 'nueva' check (estado in ('nueva','en curso','resuelta','rechazada')),
  creado     timestamptz not null default now()
);
alter table public.arrepentimientos enable row level security;
drop policy if exists "arrepentimientos: admin" on public.arrepentimientos;
create policy "arrepentimientos: admin" on public.arrepentimientos for all using (public.is_admin()) with check (public.is_admin());
grant select, update, delete on public.arrepentimientos to authenticated;

create or replace function public.crear_arrepentimiento(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if coalesce(trim(p->>'nombre'), '') = '' or coalesce(trim(p->>'pedido'), '') = '' then raise exception 'Faltan nombre y código de pedido'; end if;
  if (select count(*) from public.arrepentimientos where creado > now() - interval '1 hour') > 30 then raise exception 'Probá de nuevo en un rato'; end if;
  loop
    c := 'AR-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.arrepentimientos where code = c);
  end loop;
  insert into public.arrepentimientos (code, pedido, nombre, dni, email, telefono, recibido, comentario)
  values (c, left(upper(trim(p->>'pedido')), 20), left(trim(p->>'nombre'), 120), left(p->>'dni', 20), lower(left(p->>'email', 160)), left(p->>'telefono', 40),
          nullif(p->>'recibido', '')::date, left(p->>'comentario', 1000));
  return jsonb_build_object('code', c);
end $$;
revoke all on function public.crear_arrepentimiento(jsonb) from public;
grant execute on function public.crear_arrepentimiento(jsonb) to anon, authenticated;

-- ───────────── cotización del dólar ─────────────
-- La guarda el panel con "Actualizar ahora". La web usa la más nueva entre esta y data/dolar.json
-- (que GitHub actualiza todos los días a las 8:00).
create table if not exists public.cotizacion (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.cotizacion enable row level security;
drop policy if exists "cotización: todos la leen"   on public.cotizacion;
drop policy if exists "cotización: admin la guarda" on public.cotizacion;
create policy "cotización: todos la leen"   on public.cotizacion for select using (true);
create policy "cotización: admin la guarda" on public.cotizacion for all using (public.is_admin()) with check (public.is_admin());
grant select on public.cotizacion to anon, authenticated;
grant insert, update on public.cotizacion to authenticated;
