/**
 * Selección de rendición.
 *
 * Cada foto se guarda en tres tamaños (ver 20261127_photo_renditions.sql):
 *   sm   -> 480px   grillas, miniaturas
 *   md   -> 1280px  carousel, álbum, hero
 *   full -> 3200px  sólo el lightbox
 *
 * Las columnas son nullable: las fotos subidas antes del backfill no tienen
 * rendiciones. pickRendition() cae a la full en ese caso, así que el sitio
 * funciona igual mientras el backfill corre de a poco.
 */

export type RenditionSize = "sm" | "md" | "full";

/** Anchos reales de cada rendición. Tienen que coincidir con el upload y el backfill. */
export const RENDITION_WIDTHS = {
  sm: 480,
  md: 1280,
  full: 3200,
} as const;

type WithRenditions = {
  url?: string | null;
  url_sm?: string | null;
  url_md?: string | null;
};

type AlbumWithRenditions = {
  cover_url?: string | null;
  cover_url_sm?: string | null;
  cover_url_md?: string | null;
};

/**
 * Devuelve la URL de la foto en el tamaño pedido.
 * Si esa rendición no existe todavía, cae al siguiente tamaño disponible
 * hacia arriba y termina en la full. Nunca devuelve una URL rota.
 */
export function pickRendition(
  photo: WithRenditions | null | undefined,
  size: RenditionSize,
): string {
  if (!photo) return "";
  const full = photo.url ?? "";

  switch (size) {
    case "sm":
      return photo.url_sm || photo.url_md || full;
    case "md":
      return photo.url_md || full;
    case "full":
    default:
      return full;
  }
}

/** Igual que pickRendition pero para el cover de un álbum. */
export function pickCoverRendition(
  album: AlbumWithRenditions | null | undefined,
  size: RenditionSize,
): string {
  if (!album) return "";
  const full = album.cover_url ?? "";

  switch (size) {
    case "sm":
      return album.cover_url_sm || album.cover_url_md || full;
    case "md":
      return album.cover_url_md || full;
    case "full":
    default:
      return full;
  }
}

/**
 * Nombres de archivo de las rendiciones a partir del nombre de la full.
 * "1764-abc.webp" -> { sm: "1764-abc_sm.webp", md: "1764-abc_md.webp" }
 */
export function renditionFilenames(fullFilename: string) {
  const base = fullFilename.replace(/\.webp$/i, "");
  return {
    sm: `${base}_sm.webp`,
    md: `${base}_md.webp`,
  };
}
