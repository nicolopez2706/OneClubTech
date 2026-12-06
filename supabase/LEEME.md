# Conectar la base de datos (Supabase)

Sin este paso la web funciona en **modo demo**: cuentas, pedidos y clientes se guardan solo en el navegador de quien la mira. Con la base conectada:

- Los clientes se crean una cuenta (nombre, apellido, mail, celular, DNI, ciudad y contraseña) y ven sus pedidos.
- Cada compra de la web queda guardada con los datos del cliente, aunque compre sin cuenta.
- El panel del vendedor pide mail y contraseña, se abre desde cualquier compu o celular y lo que se publica lo ven los clientes al instante.
- La pestaña **Clientes** del panel muestra a todos los que compraron, qué y cuándo.

Supabase es gratis para este tamaño de tienda (hasta 50.000 usuarios por mes y 500 MB de datos).

## Pasos (unos 15 minutos)

1. **Crear la cuenta y el proyecto.** Entrá a [supabase.com](https://supabase.com), creá una cuenta y tocá **New project**. Nombre: `oneclub`. Región: **South America (São Paulo)**. Guardá la contraseña de la base en un lugar seguro (no hace falta pegarla en ningún lado de la web).
2. **Crear las tablas.** En el menú de la izquierda entrá a **SQL Editor → New query**, pegá todo el contenido de [`schema.sql`](schema.sql) y tocá **Run**. Tiene que decir *Success*.
3. **Avisarle a Supabase dónde está la web.** En **Authentication → URL Configuration**:
   - *Site URL*: la dirección de la web (por ejemplo `https://nicolopez2706.github.io/OneClubTech/`).
   - *Redirect URLs*: agregá `https://nicolopez2706.github.io/OneClubTech/**` (con los dos asteriscos). Sin esto, el enlace del mail de confirmación no vuelve a la web.
4. **Copiar las dos claves públicas.** En **Project Settings → API** copiá *Project URL* y la clave **anon public**. Pegalas en [`js/config.js`](../js/config.js) (o mandáselas a Claude y lo hace). La clave `service_role` **no** se pega nunca en la web.
5. **Crear tu usuario de vendedor.** Entrá a la web, andá a *Mi cuenta → Crear cuenta*, registrate y confirmá el mail. Después, en **SQL Editor**, corré esto con tu mail:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where lower(email) = lower('TU_MAIL@ejemplo.com')
   on conflict do nothing;
   ```

   Abajo tiene que decir **1 row**. Si dice *Success. No rows returned*, el mail no coincide con el de la cuenta (revisá en **Authentication → Users**). Esto se hace **solo la primera vez**. Para sumar a otras personas después, usá el panel: **Clientes → Acceso al panel** (también podés sacar el acceso desde ahí).
6. **Subir el catálogo a la base.** Entrá a `admin.html`, ingresá con tu mail y contraseña, cambiá cualquier cosa (por ejemplo un precio y volvelo a dejar igual) y tocá **Publicar en la web**. Desde ahí la tienda lee el catálogo de la base.

## Mails automáticos (cuando quieras activarlos)

1. Supabase → **Database → Extensions** → buscá **pg_net** y activala (el `schema.sql` intenta activarla solo).
2. Creá una cuenta en resend.com, verificá tu dominio y creá una API key.
3. En el panel → **Ajustes → Mails automáticos** completá remitente y clave, Guardar, y probá con "Mandarme un mail de prueba".

## Recomendado antes de lanzar

- **Mails en español y con remitente propio.** Supabase manda los mails de confirmación y de "olvidé mi contraseña" con un servidor de prueba que permite pocos envíos por hora. Para la tienda real, en **Authentication → Emails → SMTP Settings** conectá un servicio de mails (por ejemplo [Resend](https://resend.com), gratis hasta 3.000 por mes) y traducí las plantillas en **Email Templates**.
- **Que el proyecto no se pause.** En el plan gratis, si nadie usa la base durante 7 días el proyecto se pausa (se reactiva con un clic). Con tráfico real no pasa.
- **Copias de seguridad.** El plan gratis no guarda copias automáticas descargables. Bajá el Excel de Ventas y de Clientes una vez por mes, o pasá al plan Pro cuando la tienda crezca.

## Cómo está protegida la información

- Las contraseñas las guarda Supabase **encriptadas** (bcrypt). Nadie puede verlas, ni el dueño: si alguien se la olvida, la cambia desde su mail.
- Cada cliente solo puede ver y editar **sus** datos y **sus** pedidos (reglas *Row Level Security* en `schema.sql`).
- Los precios de cada pedido se **recalculan en la base** con el catálogo publicado, así que nadie puede comprar más barato tocando la página.
- Solo las cuentas de la tabla `admins` pueden ver clientes, ver todos los pedidos, cambiar el catálogo y subir fotos.
- Si alguien compra sin cuenta y después se registra con el mismo mail, sus compras anteriores pasan a su cuenta.
- La web pide permiso explícito para mandar promos (casilla en el registro y en la compra). La pestaña Clientes marca quién aceptó.
