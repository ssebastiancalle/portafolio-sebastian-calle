/**
 * Constantes del sitio, en un solo lugar.
 *
 * POR QUÉ EXISTE:
 * La URL base estaba hardcodeada en 9 archivos (layout, sitemap, robots,
 * about, contact, portfolio, album). El día que cambie el dominio hay que
 * acordarse de los 9, y el que se olvide rompe los canonical en silencio:
 * el sitio sigue andando y Google deja de indexarlo sin que nadie se entere.
 *
 * NEXT_PUBLIC_SITE_URL permite apuntar a otro dominio sin tocar código
 * (útil para previews). Si no está definida, usa el dominio de producción.
 */

/**
 * OJO CON EL www.
 * Vercel tiene conectado www.sebastiancalle.com. Para Google, el apex
 * (sebastiancalle.com) y el www son DOS SITIOS DISTINTOS. Si los canonical
 * declaran uno y el sitio se sirve en el otro, las señales se parten.
 * Este valor tiene que coincidir exactamente con el dominio primario
 * configurado en Vercel > Settings > Domains.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.sebastiancalle.com"
).replace(/\/$/, ""); // sin barra final: así `${SITE_URL}/album/x` nunca duplica la barra

export const SITE_NAME = "Sebastian Calle Photography";
export const AUTHOR_NAME = "Sebastian Calle";

/** URL absoluta a partir de una ruta relativa. `abs("/portfolio")`. */
export function abs(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
