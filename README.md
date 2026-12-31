# LUKAQUU AWARDS 🏆

Sitio oficial de la ceremonia de premios de la comunidad de **LuKaQuu**: categorías, nominados, clips, votación anónima, panel privado de administración y revelación de ganadores.

**Stack:** React 18 + TypeScript + Vite · Tailwind CSS · Framer Motion · Lucide · Supabase (PostgreSQL, Auth, Storage, RLS).

---

## 1. Ver el sitio ya mismo (modo vista previa)

```bash
npm install
npm run dev
```

Abrí http://localhost:5173.

Sin Supabase configurado, el sitio arranca en **MODO VISTA PREVIA**:

| Funciona | Pendiente de configuración |
|---|---|
| Diseño completo, animaciones, intro, partículas, sonidos | **Votación** (los botones muestran "Votación pendiente de configuración") |
| Las 17 categorías y nominados de demostración (etiqueta **DEMO**) | **Panel `/admin`** (muestra los pasos para configurarlo) |
| Navegación, páginas de categoría, contador "MUY PRONTO" | Carga de videos e imágenes, ganadores |

Una franja amarilla abajo de la pantalla avisa que estás en vista previa. No se simula ningún voto ni resultado.

---

## 2. Configurar Supabase (paso a paso)

### 2.1 Crear el proyecto
1. Entrá a https://supabase.com → **New project**. Elegí una región cercana (por ejemplo, São Paulo).
2. Guardá la contraseña de la base de datos en un lugar seguro (no se usa en el sitio).

### 2.2 Crear las tablas, la seguridad y las funciones
En **SQL Editor → New query**, pegá y ejecutá (**Run**) estos archivos, **en este orden**:

1. [`supabase/01_schema.sql`](supabase/01_schema.sql): tablas, Row Level Security, función de votación, funciones de administrador y bucket de archivos `media`.
2. [`supabase/02_seed.sql`](supabase/02_seed.sql): las 17 categorías oficiales y nominados de demostración.

Los dos scripts se pueden volver a ejecutar sin duplicar datos.

> **Ganadores automáticos:** si tu base ya existía, ejecutá también [`supabase/06_ganadores_automaticos.sql`](supabase/06_ganadores_automaticos.sql) (después de la 05). Hace que las ternas votadas se decidan solas por votos, agrega el desempate del admin y publica los ganadores automáticamente al terminar las votaciones. Se puede ejecutar más de una vez.

> **Top 3 (podio):** si tu base ya existía, ejecutá también [`supabase/07_top3.sql`](supabase/07_top3.sql) (después de la 06). Agrega el 2° y 3° puesto a los datos de la comunidad (por ejemplo Subeador y Kickero del año): se eligen en **Panel → Ganadores** y se publican junto con el ganador. Se puede ejecutar más de una vez.

> **Descripciones ocultas y tweets:** si tu base ya existía, **primero publicá la versión nueva del sitio** (commit + push) y **después** ejecutá [`supabase/08_detalles_y_tweets.sql`](supabase/08_detalles_y_tweets.sql) (la versión vieja del sitio deja de cargar los nominados con este cambio). La descripción, la estadística y el tweet de cada nominado quedan ocultos —también en la API— hasta que se publica el ganador de su terna. También agrega el campo **Tweet** a los nominados (por ejemplo, para El twittero del año). Se puede ejecutar más de una vez.

> **Ganadores publicados en vivo desde la presentación:** si tu base ya existía, **primero publicá la versión nueva del sitio** y **después** ejecutá [`supabase/09_gala_en_vivo.sql`](supabase/09_gala_en_vivo.sql) (después de la 08). Desde ahí **ningún ganador se publica solo** al cerrar las votaciones: cada uno aparece en la web cuando lo revelás en el modo presentación (o con **Publicar** en Panel → Ganadores). La primera vez oculta los ganadores que ya estuvieran publicados, para revelarlos en la gala. También agrega el interruptor **Gala en vivo**. Se puede ejecutar más de una vez (las siguientes veces no oculta nada). Si en el futuro volvés a ejecutar la 06 o la 07, ejecutá la 09 de nuevo después.

> **Anti-bots en la votación:** [`supabase/10_antibots.sql`](supabase/10_antibots.sql) (después de la 09). Ver la sección [Protección anti-bots](#protección-anti-bots-cloudflare-turnstile). Se puede ejecutar más de una vez.

> **¿Ya tenías la base creada con la versión anterior (12 categorías)?** Ejecutá [`supabase/05_nuevas_ternas.sql`](supabase/05_nuevas_ternas.sql). Renombra las 12 categorías anteriores a las nuevas **conservando nominados, votos y ganadores**, crea las que faltan, carga los nominados de Streamer del año y actualiza `cast_vote`. Se puede ejecutar más de una vez.

### Estructura de premios

| Tipo | Categorías | ¿Se vota? |
|---|---|---|
| **Datos de la comunidad** | Suscriptor del año, Subeador del año, Kickero del año, Viewer más fiel, Chatter del año, Kickero único, El twittero del año, Subeador único | No: se anuncian directo con el dato (Kick Analytics / bot del chat) |
| **Ternas de contenido** | Mejor clip del año, El susto del año, El fail del año, Stream GOTY, El troleo del año | Sí: 4–5 clips preseleccionados por terna |
| **Menciones especiales** | Chatter más gracioso, Bardero del año, Streamer del año | Sí: 3–5 personas nominadas |
| **Moderadores** | Mención especial a los mods | No: agradecimiento en bloque, sin ganador |

**Modo presentación (`/admin/presentacion`, solo admin):** pantalla completa para la gala o el stream. Muestra cada terna en grande, después sus nominados de a uno y luego todos juntos. Si un dato de la comunidad tiene podio, revela primero el 3° puesto y después el 2°. Si tiene un solo nominado (por ejemplo Suscriptor del año), no se muestra antes: va directo a la revelación. Cuando el ganador ya está definido (votaciones cerradas), al tocar **Revelar ganador** una luz recorre a los nominados, frena en el ganador y arranca la animación del trofeo, con redoble e impacto de sonido (el ganador sale del servidor: en la presentación no se elige nada). **Ese ganador se publica en la web unos 10 segundos después** (o al avanzar), para que el stream, que llega con demora, lo muestre primero; abajo se ve si ya está publicado. Si retrocedés antes, no se publica. En el cierre avisa si quedó algún ganador sin publicar. El botón **En vivo** de la barra hace que la web muestre el aviso de la gala con el link al stream (el primero cargado entre Kick, Twitch y YouTube en Configuración → Redes) y que los visitantes vean aparecer los ganadores sin recargar. En el botón de música se pueden apagar los efectos de sonido. Cierra con el agradecimiento a los mods. Se maneja con las flechas, Espacio o un presentador (clicker), con los botones de abajo o deslizando en el celular. ↓/↑ saltan de terna, **F** pone pantalla completa, **I** abre el índice. Los controles se esconden solos si no movés el mouse. Nunca muestra votos. Se abre solo desde el panel (**Modo presentación**) y pide el mismo login de admin: el público no tiene acceso.

### 2.3 Crear tu usuario de administrador
1. **Authentication → Users → Add user → Create new user**: tu email y una contraseña fuerte. Marcá **Auto Confirm User**.
2. Abrí [`supabase/03_make_admin.sql`](supabase/03_make_admin.sql), reemplazá `TU_EMAIL_AQUI@ejemplo.com` por ese email y ejecutalo. La consulta final tiene que mostrar tu email.
3. **Recomendado:** en **Authentication → Sign In / Providers**, desactivá **Allow new users to sign up**. Aunque alguien se registrara, no tendría permisos: solo los usuarios de la tabla `admins` acceden al panel. Pero así ni siquiera pueden crear cuentas.

### 2.4 Variables de entorno
1. En Supabase: **Project Settings → API** (o **API Keys**). Copiá:
   - **Project URL** → `VITE_SUPABASE_URL`
   - La clave **pública** (`anon` / `publishable`) → `VITE_SUPABASE_ANON_KEY`
2. Copiá `.env.example` como `.env` y completalo:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...   (o sb_publishable_...)
```

> ⚠️ **Nunca** uses la clave `service_role` / `secret` en este archivo. El frontend es público. Toda la seguridad la hacen las políticas RLS y las funciones del servidor, así que la clave pública es suficiente.

3. Reiniciá `npm run dev`. La franja de vista previa desaparece y el sitio lee todo desde la base de datos.

### 2.5 Entrar al panel
Andá a **http://localhost:5173/admin** e ingresá con el email y la contraseña del paso 2.3.

---

## 3. Publicar en internet

El proyecto está listo para **Netlify**. [`netlify.toml`](netlify.toml) ya define el build (`npm run build` → `dist`, Node 22), la redirección SPA (para que `/admin` y `/categoria/...` funcionen al recargar), los headers de seguridad y la caché de los archivos. También funciona en Vercel (`vercel.json`).

1. Subí el proyecto a un repositorio de GitHub (el archivo `.env` está en `.gitignore`: no se sube).
2. En Netlify: **Add new project → Import an existing project** → elegí el repo. Los campos de build se completan solos desde `netlify.toml`.
3. En **Project configuration → Environment variables** cargá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (los mismos valores de tu `.env`). Son variables de **build**: si las agregás o cambiás después, hacé **Deploys → Trigger deploy → Clear cache and deploy site**.
4. Deploy. Si usás dominio propio, configuralo en **Domain management**.
5. En Supabase → **Authentication → URL Configuration**, poné la URL de Netlify (o tu dominio) en **Site URL**.

> Los **Twitch Clips** solo se reproducen en `localhost` o en un dominio con **https** (Twitch exige el dominio del sitio como `parent`, y el código lo completa solo).

### 3.1 Publicar en Cloudflare Pages (alternativa gratis)

El plan gratis de Cloudflare Pages no cobra por tráfico ni por deploy (hasta 500 builds por mes) y su función del servidor admite 100.000 pedidos por día. El mismo repo sirve para los dos sitios: `netlify.toml` sigue siendo la única fuente de las claves públicas y de los headers de seguridad, y el script [`scripts/build-cloudflare.mjs`](scripts/build-cloudflare.mjs) los convierte al formato de Cloudflare (`dist/_headers`). La función anti-bots está en los dos lados con la misma dirección, `/api/vote-pass` (`netlify/functions/` y `functions/api/`, con la lógica compartida en `server/votePass.mjs`).

1. En [Cloudflare](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git** → elegí el repo y la rama `main`.
2. Configuración del build: **Framework preset** `None` · **Build command** `npm run build:cf` · **Build output directory** `dist`. El archivo `.node-version` ya fija Node 22.
3. En el proyecto → **Settings → Variables and Secrets** agregá, con tipo **Secret**: `TURNSTILE_SECRET_KEY` y `VOTE_PASS_SECRET` (los mismos valores que en Netlify; si no tenés el segundo a mano, en Supabase → SQL Editor: `select value from private.app_secrets where key = 'vote_pass_secret';`). Si Cloudflare pasa a ser el sitio principal, sumá también `VITE_SITE_URL` (tipo texto) con la dirección nueva, por ejemplo `https://lukaquuawards.pages.dev`: es la que aparece al compartir el link. Después, **Deployments → Retry deployment** para que se apliquen.
4. En **Turnstile** → tu widget → **Hostname management**, agregá la dirección nueva (`lukaquuawards.pages.dev` o la que te toque). Sin eso, la verificación anti-bots falla en ese sitio.
5. Entrá a `https://<tu-proyecto>.pages.dev/admin` → **Gestión de votaciones → Protección anti-bots → Probar configuración**.

> **Cuidado con los créditos de Netlify:** mientras el repo siga conectado a Netlify, cada push también publica ahí y gasta créditos. Si te pasás a Cloudflare, en Netlify → **Project configuration → Build & deploy → Continuous deployment → Stop builds**: el sitio de Netlify queda con la última versión y no se gasta más en deploys.

---

## 4. Cómo se administra (sin tocar código)

Todo se gestiona desde **`/admin`**:

| Sección | Qué podés hacer |
|---|---|
| **Resumen** | Votos totales, votos por categoría votable y una lista de pendientes (fecha sin cargar, datos demo, clips sin video, ganadores sin elegir). |
| **Categorías** | Crear, editar (nombre, descripción, ícono, tipo: dato de la comunidad / terna de contenido / mención especial / moderadores, nombre de la estadística), reordenar, ocultar, abrir o cerrar la votación (solo en contenido y menciones), eliminar. |
| **Nominados** | Agregar o editar participantes: categoría, nombre, avatar (subir o URL), descripción, estadística y video. Reordenar, duplicar en otra categoría, eliminar. |
| **Videos** | Vista de todos los clips. **Cargar video** acepta MP4 (subida de hasta 50 MB o URL), YouTube o Twitch Clip. El tipo se detecta al pegar el link y se muestra una vista previa. La miniatura es opcional: en YouTube se toma sola. |
| **Gestión de votaciones** | Ternas de contenido y menciones especiales. Total del evento, votos y % por nominado, ranking y gráficos por categoría, abrir o cerrar cada categoría, **cerrar todas**, reiniciar votos (por categoría o todos, escribiendo REINICIAR para confirmar), exportar a CSV. |
| **Ganadores** | **Ternas votadas (clips y menciones):** el ganador lo calcula el servidor solo, con los votos, al cerrarse la votación de cada terna; si hay empate (o nadie votó) elegís vos, solo entre los empatados. **Datos de la comunidad:** elegís el ganador con el dato. Los moderadores no tienen ganador. **Publicación en la gala:** nada se publica solo. Cada ganador aparece en la web cuando lo revelás en el modo presentación; desde acá podés **Publicar** u **Ocultar** uno a mano, o **Publicar todos** si la presentación se cortó. Si reabrís las votaciones, se vuelven a ocultar. El interruptor **Gala en vivo** muestra en la web el aviso de la transmisión. **Ensayar** reproduce la animación sin publicar nada. |
| **Configuración** | Fecha y hora del evento (contador), nombre, año, subtítulo, textos de portada, "Sobre el evento" y footer, datos y foto del organizador, redes sociales, interruptor general de votación y **Eliminar datos de demostración**. |

**Agregar un clip nuevo:** Videos → **Nuevo clip** (o **Cargar video** en uno existente) → pegá el link de YouTube o Twitch, o subí el MP4 → Guardar.

**Datos de demostración:** los nominados de ejemplo llevan la etiqueta **DEMO** en el sitio. Podés editarlos (y apagar "Contenido de demostración") o borrarlos todos juntos desde Configuración.

---

## 5. Seguridad y privacidad de la votación

- **Qué se vota:** solo las ternas de contenido y las menciones especiales. Los datos de la comunidad y el agradecimiento a moderadores no se votan. Lo controla el servidor: `cast_vote()` rechaza cualquier voto a otra categoría, aunque alguien llame a la API directamente.
- **Votos solo por el servidor:** el sitio llama a la función `cast_vote()` (RPC). Esa función valida que la votación esté abierta (en general y en la categoría), que la categoría esté activa y que el nominado pertenezca a ella. La tabla `votes` no acepta inserciones directas.
- **Un voto por categoría:** cada navegador genera un identificador anónimo aleatorio (localStorage + cookie propia). El servidor no lo guarda en claro: guarda `sha256(identificador + secreto del servidor)`, con una restricción única por categoría.
- **No alcanza con borrar el navegador:** hay además un **rate limiting por conexión**: como máximo 12 votos aceptados por categoría y por día desde la misma conexión, y 90 intentos cada 10 minutos. La conexión se guarda solo como **hash con sal diaria**, en una tabla separada que **no está vinculada a los votos** y se borra a las 48 h. Los límites se ajustan al principio de `cast_vote` en `01_schema.sql`.
- **Sin datos personales:** no se pide nombre, email, usuario de Kick, Twitch ni redes. No se guardan IPs asociadas a votos.
- **Resultados privados:** el público no puede leer la tabla `votes` (RLS). Las funciones de resultados (`admin_vote_results`, `admin_reset_votes`) verifican en el servidor que quien llama esté en la tabla `admins`. El sitio público nunca recibe conteos, porcentajes ni rankings.
- **Ganadores ocultos hasta revelarlos:** la tabla `winners` solo es visible para el público cuando `revealed = true`. Antes, ni siquiera inspeccionando la red se puede saber quién ganó.
- **Panel protegido:** Supabase Auth (email y contraseña) más la verificación del rol en el servidor. No hay contraseñas en el código. El código del panel se descarga solo al entrar a `/admin`.

- **Cabeceras de seguridad** (`netlify.toml`): política de contenido (CSP) que solo permite código del sitio y de los servicios que usa (Supabase, Cloudflare Turnstile) y solo reproductores de YouTube, Twitch y X; HTTPS obligatorio (HSTS); la página no se puede meter dentro de otra web. Si agregás un servicio nuevo, sumalo en `Content-Security-Policy`.

**Limitación honesta:** como la votación es anónima, **no se puede garantizar al 100%** que cada voto corresponda a una persona distinta. Alguien decidido puede votar más de una vez cambiando de navegador o de red. El sistema lo dificulta de manera razonable sin recopilar datos personales, y con la protección anti-bots activada se frena además a quien intente votar en masa con programas.

### Protección anti-bots (Cloudflare Turnstile)

Comprueba que quien vota es una persona y no un programa, casi siempre sin mostrar nada (a veces aparece un recuadro para tocar). No pide datos personales: la función del servidor (`/api/vote-pass`, en Netlify o Cloudflare Pages) recibe el desafío y solo el **hash** del identificador anónimo, y devuelve un pase firmado que vale 2 horas para ese navegador.

1. En [Cloudflare](https://dash.cloudflare.com) (cuenta gratis) → **Turnstile** → **Add widget**: dominio `lukaquuawards.netlify.app`, modo **Managed**. Copiá la **Site Key** (pública) y la **Secret Key** (privada).
2. Con el sitio nuevo ya publicado y la 09 ejecutada, ejecutá `supabase/10_antibots.sql`. Al final muestra un valor: es `VOTE_PASS_SECRET`.
3. En Netlify entrá a tu sitio (**Projects → lukaquuawards**) → **Project configuration → Environment variables** → **Add a variable** y creá `TURNSTILE_SECRET_KEY` (la Secret Key) y `VOTE_PASS_SECRET` (el valor del paso 2). Son las variables del sitio y son gratis; no confundir con "Shared environment variables" de la configuración del equipo, que es paga. **Nunca** las pongas en `netlify.toml` ni en el código. Después hace falta un deploy nuevo para que se apliquen (el push del paso 4 alcanza).
4. En `netlify.toml` pegá la Site Key en `VITE_TURNSTILE_SITE_KEY` y hacé commit + push.
5. Panel → **Gestión de votaciones → Protección anti-bots** → **Probar configuración**. Si sale bien, activá **Exigir verificación para votar**.

Mientras no la actives, un fallo de la verificación no bloquea ningún voto. Si algo anda mal durante el evento, la desactivás desde el mismo lugar.

---

## 6. Estructura del proyecto

```
supabase/
  01_schema.sql        Tablas, RLS, cast_vote, funciones admin, storage
  02_seed.sql          17 categorías + nominados DEMO
  03_make_admin.sql    Da permisos de administrador a tu usuario
  05_nuevas_ternas.sql Migración desde la versión de 12 categorías a la de 17
  06_ganadores_automaticos.sql Ganadores por votos, desempate y publicación automática
  07_top3.sql                 2° y 3° puesto (podio) para los datos de la comunidad
  08_detalles_y_tweets.sql    Descripción/estadística ocultas hasta el anuncio + tweets
  09_gala_en_vivo.sql         Ganadores publicados desde la presentación + "gala en vivo"
  10_antibots.sql             Verificación anti-bots (Turnstile) en cast_vote
server/votePass.mjs    Verifica Turnstile y firma el pase anti-bots (lógica compartida)
netlify/functions/
  vote-pass.mjs        La publica en Netlify en /api/vote-pass
functions/api/
  vote-pass.js         La publica en Cloudflare Pages en /api/vote-pass
scripts/
  build-cloudflare.mjs Build para Cloudflare Pages (claves públicas y headers desde netlify.toml)
public/og.jpg          Imagen que aparece al compartir el link
src/
  lib/                 Cliente Supabase, tipos, videos (YouTube/Twitch/MP4), identificador anónimo, sonidos, íconos
  context/             Datos públicos y votos del visitante
  components/          Tarjetas, reproductor, diálogo de voto, revelación de ganador, efectos (trofeo, partículas)
  sections/            Hero, Categorías, Nominados, Votaciones, Ganadores, Sobre el evento
  pages/               Inicio, página de categoría, 404
  admin/               Panel privado (login, pestañas, formularios, subida de archivos)
```

**Comandos:** `npm run dev` (desarrollo) · `npm run build` (verifica tipos y compila a `dist/`) · `npm run build:cf` (lo mismo, para Cloudflare Pages) · `npm run preview` (sirve el build).

---

## 7. Detalles de experiencia

- **Logo del canal:** poné el archivo en `src/assets/logo.png` (o `.webp` / `.svg`) y volvé a compilar. Aparece en la barra superior, la portada, la intro, "Sobre el evento", el footer y el login del panel. Si no está, se muestra un trofeo.
- Paleta del canal: `#101110` fondo, `#2A783A` / `#519A5E` verdes, `#FFFFFF` y `#878787` textos. Está definida en `tailwind.config.js`.

- Intro animada corta (una vez por día, se puede saltear) y trofeo central con iluminación.
- Contador regresivo configurable ("MUY PRONTO" si no hay fecha; "¡La ceremonia ya comenzó!" al llegar la hora), con **Agendar la gala** (Google Calendar o archivo .ics para iPhone/Outlook, con aviso 30 min antes). Con la gala en vivo muestra el link al stream.
- **Gala en vivo:** aviso flotante con el link al stream y ganadores que aparecen solos (la web consulta cada ~12 s solo mientras está en vivo).
- **Tarjetas para compartir** (formato historia): "Ya voté" (sin decir a quién) y una por cada ganador publicado. En el celular abren el menú de compartir; en la compu se descargan; también "Publicar en X".
- **Vista previa al compartir el link** (WhatsApp, Discord, X…): `public/og.jpg`. Si cambia el diseño, reemplazá ese archivo (1200×630).
- **Navegadores de las apps** (Instagram, TikTok, Facebook…): aviso discreto para abrir la web en el navegador (en Android, con un botón).
- **Pantalla de error amigable:** si algo falla, en vez de una pantalla en blanco aparece un botón para recargar; si se publicó una versión nueva mientras la página estaba abierta, se recarga sola.
- Sonidos de ceremonia **desactivados por defecto** (botón de parlante en la barra superior).
- Respeta "reducir movimiento" del sistema operativo. Las partículas se pausan fuera de pantalla.
- Reproductores con carga diferida: los iframes de YouTube o Twitch se crean recién al tocar play (YouTube en modo `nocookie`).
- Progreso personal de votación ("votaste en X de 8"), que solo ve cada visitante.
