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
  estado        text not null default 'pendiente' check (estado in ('pendiente','confirmado','enviado','entregado','cancelado','borrado')),
  notas         text,
  created_at    timestamptz not null default now()
);
alter table public.orders add column if not exists envio_usd numeric(12,2) not null default 0;
alter table public.orders add column if not exists provincia text;
-- cancelados: motivo (opcional) y en qué estado estaba, para poder reactivarlo
alter table public.orders add column if not exists motivo_cancelacion text;
alter table public.orders add column if not exists estado_previo text;
-- borrados (papelera): no cuentan en ningún lado, pero se pueden recuperar
alter table public.orders add column if not exists motivo_borrado text;
-- estado "enviado" (o listo para retirar): manda el mail "tu pedido salió"
alter table public.orders drop constraint if exists orders_estado_check;
alter table public.orders add constraint orders_estado_check check (estado in ('pendiente','confirmado','enviado','entregado','cancelado','borrado'));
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
create policy "pedidos: propios o admin" on public.orders for select using ((user_id = auth.uid() and estado <> 'borrado') or public.is_admin());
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

-- Stock según el estado del pedido:
--   pendiente                       → reserva las unidades (la web no las ofrece, el stock no cambia)
--   confirmado / enviado / entregado → descuenta las unidades del stock
--   cancelado o borrado              → devuelve las unidades al stock
-- La web muestra disponible = stock − reservado, así dos clientes no compran la misma última unidad.
create or replace function public.orders_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.estado in ('confirmado', 'enviado', 'entregado') then perform public.mover_stock(new.items, -1); end if;
  elsif tg_op = 'UPDATE' then
    if old.estado not in ('confirmado', 'enviado', 'entregado') and new.estado in ('confirmado', 'enviado', 'entregado') then perform public.mover_stock(new.items, -1);
    elsif old.estado in ('confirmado', 'enviado', 'entregado') and new.estado not in ('confirmado', 'enviado', 'entregado') then perform public.mover_stock(old.items, 1); end if;
  elsif tg_op = 'DELETE' then
    if old.estado in ('confirmado', 'enviado', 'entregado') then perform public.mover_stock(old.items, 1); end if;
    return old;
  end if;
  return new;
end $$;

-- Clave de variante de un ítem de pedido ("256 GB|Negro").
create or replace function public.item_vkey(it jsonb) returns text language sql immutable as $$
  select coalesce((select string_agg(x, '|' order by n) from jsonb_array_elements_text(coalesce(it->'opts', '[]'::jsonb)) with ordinality as t(x, n)), '')
$$;
-- Unidades apartadas por pedidos pendientes (todavía sin confirmar).
create or replace function public.reservado(p_producto text, p_variante text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(greatest(1, coalesce((x->>'qty')::int, 1))), 0)::int
  from public.orders o, jsonb_array_elements(o.items) x
  where o.estado = 'pendiente' and x->>'id' = p_producto and public.item_vkey(x) = p_variante
$$;
revoke all on function public.reservado(text, text) from public, anon, authenticated;
-- Lo que ve la tienda: disponible por variante.
create or replace function public.stock_web() returns table (producto text, variante text, cantidad int)
language sql stable security definer set search_path = public as $$
  with r as (
    select x->>'id' as p, public.item_vkey(x) as v, sum(greatest(1, coalesce((x->>'qty')::int, 1))) as q
    from public.orders o, jsonb_array_elements(o.items) x
    where o.estado = 'pendiente' group by 1, 2
  )
  select i.producto, i.variante, greatest(0, i.cantidad - coalesce(r.q, 0))::int
  from public.inventario i left join r on r.p = i.producto and r.v = i.variante
$$;
revoke all on function public.stock_web() from public;
grant execute on function public.stock_web() to anon, authenticated;

-- Pasaje al nuevo criterio (se hace una sola vez): antes se descontaba al crear el pedido,
-- así que a los pedidos pendientes se les devuelve el stock (ahora quedan como reservados).
create table if not exists public.migraciones (nombre text primary key, hecha timestamptz not null default now());
alter table public.migraciones enable row level security;
do $$
declare o record;
begin
  if not exists (select 1 from public.migraciones where nombre = 'stock_reserva_pendiente') then
    for o in select items from public.orders where estado = 'pendiente' loop
      perform public.mover_stock(o.items, 1);
    end loop;
    insert into public.migraciones (nombre) values ('stock_reserva_pendiente');
  end if;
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
      disp := greatest(0, coalesce(disp, 0) - public.reservado(p->>'id', vkey));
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

-- ═════════════ mails automáticos ═════════════
-- Los manda la base con Resend (resend.com) a través de pg_net. Mientras el remitente o la clave
-- estén vacíos (panel → Ajustes → Mails automáticos) no se manda nada y el pedido funciona igual.
do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then raise notice 'pg_net no está disponible: los mails quedan apagados (%).', sqlerrm;
end $$;

create table if not exists public.mail_config (
  id              int primary key default 1 check (id = 1),
  remitente       text not null default '',   -- ej: One Club <pedidos@tudominio.com.ar>
  api_key         text not null default '',   -- clave de Resend (re_…); solo la ven los admins
  responder_a     text not null default '',   -- adónde llegan las respuestas del cliente
  sitio           text not null default 'https://nicolopez2706.github.io/OneClubTech/',
  pedido_recibido boolean not null default true,
  pedido_enviado  boolean not null default true,
  stock_vuelve    boolean not null default true,
  updated_at      timestamptz not null default now()
);
insert into public.mail_config (id) values (1) on conflict (id) do nothing;
alter table public.mail_config enable row level security;
drop policy if exists "mails: solo admin" on public.mail_config;
create policy "mails: solo admin" on public.mail_config for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.mail_config to authenticated;

create table if not exists public.mails_log (
  id      bigint generated always as identity primary key,
  para    text,
  asunto  text,
  tipo    text,              -- pedido, enviado, stock, prueba
  estado  text,              -- enviado, sin configurar, error
  detalle text,
  creado  timestamptz not null default now()
);
alter table public.mails_log enable row level security;
drop policy if exists "mails log: solo admin" on public.mails_log;
create policy "mails log: solo admin" on public.mails_log for select using (public.is_admin());
grant select on public.mails_log to authenticated;

-- texto seguro para meter en el HTML del mail
create or replace function public.h(t text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;')
$$;
create or replace function public.usd(n numeric) returns text language sql immutable as $$
  select 'USD ' || replace(to_char(round(coalesce(n, 0)), 'FM999,999,990'), ',', '.')
$$;

-- plantilla con los colores de la marca
create or replace function public.mail_html(p_titulo text, p_cuerpo text, p_boton text default null, p_link text default null) returns text
language sql immutable as $$
  select '<div style="background:#0a0a0a;padding:32px 12px;font-family:Arial,Helvetica,sans-serif">'
    || '<div style="max-width:540px;margin:0 auto;background:#151515;border:1px solid #262626;border-radius:18px;padding:32px 28px;color:#e8e8e8;font-size:15px;line-height:1.55">'
    || '<p style="margin:0 0 22px;font-size:20px;font-weight:bold;color:#ffffff"><span style="color:#ff4a1c">&#9679;</span> One Club</p>'
    || '<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#ffffff">' || p_titulo || '</h1>'
    || p_cuerpo
    || coalesce('<p style="margin:28px 0 4px"><a href="' || public.h(p_link) || '" style="display:inline-block;background:#ff4a1c;background-image:linear-gradient(90deg,#ff2e12,#ff6a00);color:#ffffff;text-decoration:none;padding:13px 24px;border-radius:999px;font-weight:bold">' || p_boton || '</a></p>', '')
    || '<p style="margin:30px 0 0;font-size:12px;color:#8a8a8a">One Club · Córdoba, Argentina. Si tenés dudas, respondé este mail o escribinos por WhatsApp.</p>'
    || '</div></div>'
$$;

-- manda un mail (o lo anota como "sin configurar") y deja registro
create or replace function public.enviar_mail(p_para text, p_asunto text, p_html text, p_tipo text) returns boolean
language plpgsql security definer set search_path = public as $$
declare c public.mail_config; rid bigint; body jsonb;
begin
  select * into c from public.mail_config where id = 1;
  if coalesce(trim(p_para), '') = '' then return false; end if;
  if c.id is null or trim(c.remitente) = '' or trim(c.api_key) = '' then
    insert into public.mails_log (para, asunto, tipo, estado, detalle) values (p_para, p_asunto, p_tipo, 'sin configurar', 'Completá remitente y clave en Ajustes');
    return false;
  end if;
  body := jsonb_build_object('from', trim(c.remitente), 'to', jsonb_build_array(trim(p_para)), 'subject', p_asunto, 'html', p_html);
  if trim(c.responder_a) <> '' then body := body || jsonb_build_object('reply_to', trim(c.responder_a)); end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)' into rid
      using 'https://api.resend.com/emails', body,
            jsonb_build_object('Authorization', 'Bearer ' || trim(c.api_key), 'Content-Type', 'application/json');
    insert into public.mails_log (para, asunto, tipo, estado, detalle) values (p_para, p_asunto, p_tipo, 'enviado', 'pedido ' || rid);
    return true;
  exception when others then
    insert into public.mails_log (para, asunto, tipo, estado, detalle) values (p_para, p_asunto, p_tipo, 'error', left(sqlerrm, 300));
    return false;
  end;
end $$;

-- detalle de productos de un pedido, para el mail
create or replace function public.mail_items(p_items jsonb, p_envio numeric, p_total numeric) returns text
language sql immutable as $$
  select '<table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:14px;color:#e8e8e8">'
    || coalesce(string_agg('<tr><td style="padding:8px 0;color:#e8e8e8;border-bottom:1px solid #262626">' || (x->>'qty') || '&times; ' || public.h(x->>'name')
         || case when jsonb_array_length(coalesce(x->'opts', '[]'::jsonb)) > 0 then ' <span style="color:#8a8a8a">(' || public.h((select string_agg(o, ', ') from jsonb_array_elements_text(x->'opts') o)) || ')</span>' else '' end
         || '</td><td style="padding:8px 0;color:#e8e8e8;border-bottom:1px solid #262626;text-align:right;white-space:nowrap">' || public.usd((x->>'price')::numeric * (x->>'qty')::int) || '</td></tr>', ''), '')
    || case when coalesce(p_envio, 0) > 0 then '<tr><td style="padding:8px 0;color:#8a8a8a">Envío</td><td style="padding:8px 0;color:#e8e8e8;text-align:right">' || public.usd(p_envio) || '</td></tr>' else '' end
    || '<tr><td style="padding:12px 0 0;font-weight:bold;color:#ffffff">Total</td><td style="padding:12px 0 0;text-align:right;font-weight:bold;color:#ffffff">' || public.usd(p_total) || '</td></tr></table>'
  from jsonb_array_elements(p_items) x
$$;

-- "Recibimos tu pedido" (pedidos de la web) y "Tu pedido salió / está listo para retirar"
create or replace function public.orders_mails() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.mail_config; nombre text; retiro boolean; cuerpo text;
begin
  begin
    select * into c from public.mail_config where id = 1;
    if c.id is null or new.email is null then return null; end if;
    nombre := public.h(split_part(trim(coalesce(new.nombre, '')), ' ', 1));
    retiro := coalesce(new.entrega, '') ilike 'retiro%';
    if tg_op = 'INSERT' and new.canal = 'web' and c.pedido_recibido then
      cuerpo := '<p style="margin:0">Hola ' || nombre || ', ¡gracias por tu compra! Ya tenemos tu pedido <b style="color:#fff">' || public.h(new.code) || '</b>. '
        || 'Te vamos a escribir para confirmar el pago y coordinar ' || case when retiro then 'el retiro.' else 'el envío.' end || '</p>'
        || public.mail_items(new.items, new.envio_usd, new.total_usd)
        || '<p style="margin:0;color:#b5b5b5;font-size:14px">Pago: ' || public.h(new.pago) || '<br>Entrega: ' || public.h(new.entrega)
        || case when not retiro and coalesce(new.direccion, '') <> '' then ' · ' || public.h(new.direccion) || coalesce(', ' || public.h(new.provincia), '') else '' end || '</p>';
      perform public.enviar_mail(new.email, 'Recibimos tu pedido ' || new.code, public.mail_html('Recibimos tu pedido', cuerpo, 'Ver mis pedidos', c.sitio || 'cuenta.html'), 'pedido');
    elsif tg_op = 'UPDATE' and new.estado = 'enviado' and old.estado is distinct from 'enviado' and c.pedido_enviado then
      cuerpo := case when retiro
        then '<p style="margin:0">Hola ' || nombre || ', tu pedido <b style="color:#fff">' || public.h(new.code) || '</b> ya está listo. Podés pasar a buscarlo cuando quieras dentro del horario que coordinamos.</p>'
        else '<p style="margin:0">Hola ' || nombre || ', tu pedido <b style="color:#fff">' || public.h(new.code) || '</b> ya salió. Te escribimos con el seguimiento para que sepas cuándo llega.</p>' end
        || public.mail_items(new.items, new.envio_usd, new.total_usd);
      perform public.enviar_mail(new.email, case when retiro then 'Tu pedido ' || new.code || ' está listo para retirar' else 'Tu pedido ' || new.code || ' está en camino' end,
        public.mail_html(case when retiro then 'Tu pedido está listo' else 'Tu pedido está en camino' end, cuerpo, 'Ver mis pedidos', c.sitio || 'cuenta.html'), 'enviado');
    end if;
  exception when others then raise warning 'mail de pedido: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists orders_mails on public.orders;
create trigger orders_mails after insert or update of estado on public.orders
  for each row execute function public.orders_mails();

-- ═════════════ "Avisame cuando vuelva" ═════════════
create table if not exists public.avisos_stock (
  id       bigint generated always as identity primary key,
  email    text not null,
  producto text not null,
  variante text not null default '',   -- "256 GB|Negro"; vacío = cualquier variante
  user_id  uuid references auth.users (id) on delete set null,
  creado   timestamptz not null default now(),
  avisado  timestamptz,
  unique (email, producto, variante)
);
alter table public.avisos_stock enable row level security;
drop policy if exists "avisos: solo admin" on public.avisos_stock;
create policy "avisos: solo admin" on public.avisos_stock for all using (public.is_admin()) with check (public.is_admin());
grant select, delete on public.avisos_stock to authenticated;

create or replace function public.crear_aviso_stock(p_email text, p_producto text, p_variante text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare mail text := lower(left(trim(coalesce(p_email, '')), 160));
begin
  if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Revisá el mail'; end if;
  if not exists (select 1 from public.catalog, jsonb_array_elements(data->'products') x where id = 1 and x->>'id' = p_producto) then
    raise exception 'Ese producto ya no está disponible';
  end if;
  if (select count(*) from public.avisos_stock where email = mail and creado > now() - interval '1 day') >= 15 then
    raise exception 'Ya anotaste muchos avisos hoy con este mail';
  end if;
  insert into public.avisos_stock (email, producto, variante, user_id)
  values (mail, p_producto, left(coalesce(p_variante, ''), 200), auth.uid())
  on conflict (email, producto, variante) do update set avisado = null, creado = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.crear_aviso_stock(text, text, text) from public;
grant execute on function public.crear_aviso_stock(text, text, text) to anon, authenticated;

-- Manda el aviso a quienes esperan un producto que volvió a tener stock.
create or replace function public.avisar_stock(p_producto text) returns int
language plpgsql security definer set search_path = public as $$
declare c public.mail_config; p jsonb; a record; n int := 0; con_inv boolean; nombre text; link text;
begin
  select * into c from public.mail_config where id = 1;
  if c.id is null or not c.stock_vuelve then return 0; end if;
  select x into p from public.catalog, jsonb_array_elements(data->'products') x where id = 1 and x->>'id' = p_producto limit 1;
  if p is null or p->>'stock' = 'false' then return 0; end if;
  con_inv := exists (select 1 from public.inventario where producto = p_producto);
  for a in select * from public.avisos_stock where producto = p_producto and avisado is null loop
    continue when con_inv and not exists (select 1 from public.stock_web() i where i.producto = p_producto and i.cantidad > 0 and (a.variante = '' or i.variante = a.variante));
    nombre := (p->>'name') || case when a.variante <> '' then ' (' || replace(a.variante, '|', ', ') || ')' else '' end;
    link := c.sitio || 'producto.html?id=' || p_producto;
    if public.enviar_mail(a.email, 'Volvió el ' || nombre,
         public.mail_html('Volvió el ' || public.h(nombre),
           '<p style="margin:0">Nos pediste que te avisemos: ya tenemos stock de <b style="color:#fff">' || public.h(nombre) || '</b> a ' || public.usd((p->>'price')::numeric) || '. Las unidades son pocas, así que si lo querés no lo dejes pasar.</p>',
           'Ver el producto', link), 'stock') then
      update public.avisos_stock set avisado = now() where id = a.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create or replace function public.inventario_avisos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cantidad > 0 and (tg_op = 'INSERT' or coalesce(old.cantidad, 0) <= 0) then
    begin perform public.avisar_stock(new.producto);
    exception when others then raise warning 'aviso de stock: %', sqlerrm; end;
  end if;
  return null;
end $$;
drop trigger if exists inventario_avisos on public.inventario;
create trigger inventario_avisos after insert or update of cantidad on public.inventario
  for each row execute function public.inventario_avisos();

-- productos que estaban marcados "sin stock" en el catálogo y vuelven
create or replace function public.catalog_avisos() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  for pid in
    select x->>'id' from jsonb_array_elements(new.data->'products') x
    where coalesce(x->>'stock', '') <> 'false'
      and exists (select 1 from jsonb_array_elements(coalesce(old.data->'products', '[]'::jsonb)) y where y->>'id' = x->>'id' and y->>'stock' = 'false')
  loop
    begin perform public.avisar_stock(pid);
    exception when others then raise warning 'aviso de stock: %', sqlerrm; end;
  end loop;
  return null;
end $$;
drop trigger if exists catalog_avisos on public.catalog;
create trigger catalog_avisos after update on public.catalog
  for each row execute function public.catalog_avisos();

-- mail de prueba desde el panel
create or replace function public.mail_prueba(p_para text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo para el vendedor'; end if;
  return public.enviar_mail(p_para, 'Prueba de mails de One Club',
    public.mail_html('¡Los mails funcionan!', '<p style="margin:0">Así les van a llegar a tus clientes los avisos de pedido recibido, pedido enviado y stock disponible.</p>'), 'prueba');
end $$;

-- Estas funciones solo las usa la base: nadie puede llamarlas desde la web.
revoke all on function public.enviar_mail(text, text, text, text) from public, anon, authenticated;
revoke all on function public.avisar_stock(text) from public, anon, authenticated;
revoke all on function public.mail_prueba(text) from public, anon;
grant execute on function public.mail_prueba(text) to authenticated;

-- ═════════════ opiniones de clientes ═════════════
-- Solo pueden opinar quienes compraron ese producto (pedido confirmado, enviado o entregado).
create table if not exists public.resenas (
  id        bigint generated always as identity primary key,
  producto  text not null,
  user_id   uuid not null references auth.users (id) on delete cascade,
  nombre    text not null,
  estrellas int not null check (estrellas between 1 and 5),
  texto     text not null default '',
  visible   boolean not null default true,
  creado    timestamptz not null default now(),
  unique (producto, user_id)
);
create index if not exists resenas_producto_idx on public.resenas (producto, creado desc);
alter table public.resenas enable row level security;
drop policy if exists "reseñas: se ven las visibles" on public.resenas;
drop policy if exists "reseñas: admin modera"        on public.resenas;
drop policy if exists "reseñas: admin borra"         on public.resenas;
create policy "reseñas: se ven las visibles" on public.resenas for select using (visible or user_id = auth.uid() or public.is_admin());
create policy "reseñas: admin modera"        on public.resenas for update using (public.is_admin()) with check (public.is_admin());
create policy "reseñas: admin borra"         on public.resenas for delete using (public.is_admin());
grant select on public.resenas to anon, authenticated;
grant update, delete on public.resenas to authenticated;

create or replace function public.crear_resena(p_producto text, p_estrellas int, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); prof public.profiles; nom text; r public.resenas;
begin
  if uid is null then raise exception 'Ingresá con tu cuenta para opinar'; end if;
  if p_estrellas is null or p_estrellas < 1 or p_estrellas > 5 then raise exception 'Elegí de 1 a 5 estrellas'; end if;
  if not exists (
    select 1 from public.orders o, jsonb_array_elements(o.items) x
    where o.user_id = uid and o.estado in ('confirmado', 'enviado', 'entregado') and x->>'id' = p_producto
  ) then raise exception 'Solo pueden opinar quienes compraron este producto en One Club'; end if;
  select * into prof from public.profiles where id = uid;
  nom := trim(coalesce(prof.nombre, '') || ' ' || left(coalesce(prof.apellido, ''), 1) || case when coalesce(prof.apellido, '') <> '' then '.' else '' end);
  if nom = '' then nom := 'Cliente de One Club'; end if;
  insert into public.resenas (producto, user_id, nombre, estrellas, texto)
  values (p_producto, uid, left(nom, 60), p_estrellas, left(trim(coalesce(p_texto, '')), 1000))
  on conflict (producto, user_id) do update set estrellas = excluded.estrellas, texto = excluded.texto, nombre = excluded.nombre, creado = now()
  returning * into r;
  return jsonb_build_object('id', r.id);
end $$;
revoke all on function public.crear_resena(text, int, text) from public, anon;
grant execute on function public.crear_resena(text, int, text) to authenticated;

-- Si se cancela un pedido que tenía unidades apartadas, puede volver a haber stock: avisar a quienes esperaban.
create or replace function public.orders_libera_avisos() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  if (tg_op = 'DELETE' and old.estado = 'pendiente')
     or (tg_op = 'UPDATE' and old.estado = 'pendiente' and new.estado in ('cancelado', 'borrado')) then
    for pid in select distinct x->>'id' from jsonb_array_elements(old.items) x loop
      begin perform public.avisar_stock(pid);
      exception when others then raise warning 'aviso de stock: %', sqlerrm; end;
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists orders_libera_avisos on public.orders;
create trigger orders_libera_avisos after update of estado or delete on public.orders
  for each row execute function public.orders_libera_avisos();

-- Al cancelar o borrar se guarda el estado anterior (para "Reactivar" / "Recuperar"); al volver se limpia el motivo.
create or replace function public.orders_cancelacion() returns trigger
language plpgsql as $$
begin
  if new.estado in ('cancelado', 'borrado') and old.estado is distinct from new.estado then
    new.estado_previo := old.estado;
  end if;
  if old.estado = 'cancelado' and new.estado not in ('cancelado', 'borrado') then new.motivo_cancelacion := null; end if;
  if old.estado = 'borrado' and new.estado <> 'borrado' then new.motivo_borrado := null; end if;
  return new;
end $$;
drop trigger if exists orders_cancelacion on public.orders;
create trigger orders_cancelacion before update of estado on public.orders
  for each row execute function public.orders_cancelacion();

-- ═════════════ administradores del panel ═════════════
-- Desde el panel (Clientes → Acceso al panel) un admin puede dar o sacar acceso a otras cuentas, sin SQL.
-- La persona tiene que haberse creado una cuenta en la web (Mi cuenta → Crear cuenta) con ese mail.
create or replace function public.admin_lista()
returns table (user_id uuid, email text, nombre text, creado timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo para el vendedor'; end if;
  return query
    select a.user_id, u.email::text, trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), a.created_at
    from public.admins a join auth.users u on u.id = a.user_id left join public.profiles p on p.id = a.user_id
    order by a.created_at;
end $$;

create or replace function public.admin_agregar(p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Solo para el vendedor'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if uid is null then raise exception 'No hay ninguna cuenta con ese mail. Pedile que se cree una en la web (Mi cuenta → Crear cuenta) y probá de nuevo.'; end if;
  insert into public.admins (user_id) values (uid) on conflict do nothing;
  return lower(trim(p_email));
end $$;

create or replace function public.admin_quitar(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo para el vendedor'; end if;
  if p_user = auth.uid() then raise exception 'No podés sacarte el acceso a vos mismo.'; end if;
  if (select count(*) from public.admins) <= 1 then raise exception 'Tiene que quedar al menos un administrador.'; end if;
  delete from public.admins where user_id = p_user;
end $$;

revoke all on function public.admin_lista() from public, anon;
revoke all on function public.admin_agregar(text) from public, anon;
revoke all on function public.admin_quitar(uuid) from public, anon;
grant execute on function public.admin_lista() to authenticated;
grant execute on function public.admin_agregar(text) to authenticated;
grant execute on function public.admin_quitar(uuid) to authenticated;
