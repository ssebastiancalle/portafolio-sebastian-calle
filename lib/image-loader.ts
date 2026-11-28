/**
 * Custom image loader.
 *
 * POR QUÉ EXISTE:
 * Las fotos que subimos a Supabase YA salen comprimidas del browser
 * (browser-image-compression: WebP, máx 3200px, q0.95). Pasarlas de nuevo
 * por el optimizador de Vercel sólo las re-escala, y cada combinación
 * imagen x ancho x formato cuesta una "transformation".
 *
 * En el plan Hobby hay 5.000 transformations cada 30 días. Pasado ese
 * número, /_next/image devuelve HTTP 402 y el browser muestra el alt
 * en vez de la foto. Eso fue exactamente lo que rompió el sitio.
 *
 * Este loader evita /_next/image por completo:
 *   - Supabase  -> devolvemos la URL pública tal cual (ya es WebP optimizado)
 *   - Unsplash  -> redimensionamos en el CDN de Unsplash, que es gratis
 *   - resto     -> URL sin tocar
 *
 * Resultado: 0 transformations de Vercel. Para siempre, no hasta fin de mes.
 *
 * VOLVER ATRÁS:
 * Poner NEXT_PUBLIC_USE_VERCEL_IMAGE_OPT=1 en las env vars de Vercel.
 * Sólo hacelo con plan Pro y después de generar las miniaturas.
 */

type LoaderArgs = {
  src: string;
  width: number;
  quality?: number;
};

export default function imageLoader({ src, width, quality }: LoaderArgs): string {
  // Rutas relativas (/public): las sirve Next como archivo estático.
  if (src.startsWith("/")) return src;

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return src;
  }

  // Unsplash redimensiona gratis en su propio CDN.
  if (url.hostname === "images.unsplash.com") {
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    url.searchParams.set("auto", "format");
    url.searchParams.set("fit", "crop");
    return url.toString();
  }

  // Supabase Storage: la imagen ya está en WebP y pesa poco.
  // Las transformaciones de Supabase son de pago, así que servimos el original.
  if (url.hostname.endsWith(".supabase.co")) {
    return url.toString();
  }

  return src;
}
