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
