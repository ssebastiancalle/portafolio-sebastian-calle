-- ============================================================
--  Schema de referencia — portafolio Sebastian Calle
--
--  Generado el 2026-11-27 a partir de information_schema contra la base
--  de producción. Documenta las COLUMNAS reales.
--
--  LEER ESTO ANTES DE USARLO:
--
--  La versión anterior de este archivo estaba desactualizada y no coincidía
--  con la base real: creaba un bucket "photos" cuando el código usa
--  "Albumes", y le faltaban la mitad de las columnas. Eso hizo perder tiempo
--  y casi produce una migración mal hecha.
--
--  Si agregás una columna o una tabla por el dashboard de Supabase,
--  ACTUALIZÁ ESTE ARCHIVO en el mismo commit. Un schema que miente es peor
--  que no tener schema: el que lo lea va a confiar en él.
--
--  ALCANCE: esto cubre columnas, tipos, nullability y defaults.
--  NO está verificado contra la base: claves foráneas, índices, políticas
--  RLS y triggers. Esas secciones están marcadas con TODO más abajo.
-- ============================================================


-- ------------------------------------------------------------
--  albums
-- ------------------------------------------------------------
create table if not exists albums (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid,                                 -- presente en la base; el código no lo usa
  title           text not null,
  name            text,                                 -- el código prefiere `name` y cae a `title`
  slug            text,                                 -- se usa como id en la URL /album/[slug]
  description     text,
  location        text,                                 -- se mapea a locationCreated en el JSON-LD
  alt             text,                                 -- alt por defecto para las fotos del álbum
  cover_photo_id  uuid,                                 -- presente en la base; el código no lo usa
  cover_url       text,                                 -- full 3200px
  cover_url_sm    text,                                 -- 480px  (backfill 2026-11-27)
  cover_url_md    text,                                 -- 1280px (backfill 2026-11-27)
  visibility      text default 'private',               -- OJO: ver nota abajo
  "order"         integer default 0,
  created_at      timestamptz default now()
);

-- NOTA SOBRE visibility
-- El default es 'private', y getAlbums() filtra por visibility = 'public'.
-- O sea: un álbum recién creado desde /admin/upload NO aparece en el sitio
-- hasta que alguien lo marca como público desde el panel. Si parece un bug
-- ("subí fotos y no se ven"), es esto.


-- ------------------------------------------------------------
--  photos
-- ------------------------------------------------------------
create table if not exists photos (
  id            uuid primary key default gen_random_uuid(),
  album_id      uuid not null,
  url           text not null,                          -- full 3200px WebP
  url_sm        text,                                   -- 480px  (backfill 2026-11-27)
  url_md        text,                                   -- 1280px (backfill 2026-11-27)
  storage_path  text not null,                          -- path dentro del bucket "Albumes"
  filename      text not null,
  mime_type     text default 'image/webp',
  alt           text,
  "order"       integer default 0,
  visibility    text default 'public',

  -- EXIF, extraído en el browser al subir (exifr)
  taken_at      timestamptz,
  lat           double precision,
  lng           double precision,
  altitude      double precision,
  camera_make   text,
  camera_model  text,
  width         integer,
  height        integer,
  exif_raw      jsonb,

  -- Layout libre del álbum (el editor de canvas en /admin/album/[id])
  scale         double precision default 1.0,
  canvas_x      double precision,
  canvas_y      double precision,
  canvas_w      double precision,
  canvas_h      double precision,

  created_at    timestamptz default now()
);


-- ------------------------------------------------------------
--  site_settings — pares clave/valor, los lee /api/settings
-- ------------------------------------------------------------
create table if not exists site_settings (
  key    text primary key,
  value  text
);


-- ------------------------------------------------------------
--  Storage
-- ------------------------------------------------------------
-- El bucket se llama "Albumes" (con mayúscula y sin tilde) y es público.
-- NO es "photos": la versión vieja de este archivo decía eso y era falso.
--
-- Los archivos se suben con cacheControl 31536000 (1 año). Es seguro porque
-- cada nombre lleva timestamp + uuid, así que el contenido de una URL nunca
-- cambia. Sin eso Supabase manda max-age=3600 y los CDN revalidan cada hora,
-- que fue parte de lo que reventó la cuota de imágenes de Vercel.
--
-- Convención de nombres:
--   <timestamp>-<uuid>.webp      full   3200px
--   <timestamp>-<uuid>_md.webp   medium 1280px
--   <timestamp>-<uuid>_sm.webp   small   480px
-- La genera renditionFilenames() en lib/renditions.ts. Si la cambiás ahí,
-- actualizá también scripts/backfill-renditions.mjs.


-- ------------------------------------------------------------
--  TODO — no verificado contra la base
-- ------------------------------------------------------------
-- Lo de abajo es lo que el código DA POR SUPUESTO. No está confirmado
-- contra producción. Antes de usar este archivo para recrear la base
-- desde cero, verificá estas cuatro cosas y documentá lo que encuentres:
--
--   1. FOREIGN KEYS
--      El código asume photos.album_id -> albums.id on delete cascade.
--        select conname, pg_get_constraintdef(oid)
--        from pg_constraint
--        where conrelid in ('photos'::regclass, 'albums'::regclass);
--
--   2. ÍNDICES
--        select tablename, indexname, indexdef from pg_indexes
--        where schemaname = 'public';
--
--   3. POLÍTICAS RLS
--      El código asume: lectura pública, y toda escritura vía service_role
--      (por eso el backfill necesita la service role key).
--        select tablename, policyname, cmd, qual
--        from pg_policies where schemaname = 'public';
--
--   4. POLÍTICAS DE STORAGE sobre el bucket "Albumes".
--        select * from storage.buckets where id = 'Albumes';
--        select policyname, cmd from pg_policies
--        where schemaname = 'storage' and tablename = 'objects';
