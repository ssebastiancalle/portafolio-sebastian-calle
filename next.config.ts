import type { NextConfig } from "next";

/**
 * Cuando está en "1" volvemos al optimizador de Vercel (/_next/image).
 * Default: apagado -> usamos lib/image-loader.ts y gastamos 0 transformations.
 * No lo prendas sin plan Pro: el plan Hobby son 5.000 transformations/30 días
 * y pasado ese número las imágenes devuelven 402.
 */
const useVercelImageOpt = process.env.NEXT_PUBLIC_USE_VERCEL_IMAGE_OPT === "1";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],

    // Loader propio -> las imágenes no pasan por /_next/image.
    ...(useVercelImageOpt
      ? {}
      : {
          loader: "custom" as const,
          loaderFile: "./lib/image-loader.ts",
        }),

    // --- Lo de abajo sólo aplica si volvés al optimizador de Vercel ---

    // Next 15 default: 60 segundos. Supabase manda max-age=3600.
    // Con TTL corto cada imagen se revalida sola y CADA revalidación
    // es una transformación nueva, por región.
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [256, 384],
    formats: ["image/webp"],
    qualities: [75],
  },
};

export default nextConfig;
