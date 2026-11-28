-- Resincroniza cover_url_sm / cover_url_md con la portada real del álbum.
--
-- POR QUÉ HACE FALTA:
-- El PATCH de /api/albums/[id] actualizaba cover_url pero NO sus rendiciones.
-- Resultado: al cambiar la portada desde el admin, cover_url apuntaba a la
-- foto nueva pero cover_url_sm/md seguían apuntando a la vieja, y como el
-- front lee la rendición primero, seguía mostrando la portada anterior.
-- Desde el fix de 2026-11-28 el endpoint las actualiza juntas; esto repara
-- las filas que quedaron inconsistentes antes de ese fix.
--
-- Es idempotente: correlo las veces que quieras.

-- 1) Portadas que SÍ corresponden a una foto del álbum: copiar sus rendiciones.
update albums a
set cover_url_sm = p.url_sm,
    cover_url_md = p.url_md
from photos p
where p.album_id = a.id
  and p.url = a.cover_url
  and (a.cover_url_sm is distinct from p.url_sm
    or a.cover_url_md is distinct from p.url_md);

-- 2) Portadas que no corresponden a ninguna foto del álbum: limpiar.
--    Mejor null (el front cae a la full y se ve la portada correcta)
--    que una rendición de otra imagen.
update albums a
set cover_url_sm = null,
    cover_url_md = null
where a.cover_url is not null
  and not exists (
    select 1 from photos p
    where p.album_id = a.id and p.url = a.cover_url
  )
  and (a.cover_url_sm is not null or a.cover_url_md is not null);
