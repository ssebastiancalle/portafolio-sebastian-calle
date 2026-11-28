-- Renditions: versiones chicas de cada foto, generadas en el browser al subir.
-- Nullable a propósito: las fotos viejas quedan en NULL hasta que corra el
-- backfill, y pickRendition() cae a la URL full mientras tanto.

alter table photos
  add column if not exists url_sm text,
  add column if not exists url_md text;

alter table albums
  add column if not exists cover_url_sm text,
  add column if not exists cover_url_md text;

create index if not exists photos_missing_renditions_idx
  on photos (id)
  where url_md is null;
