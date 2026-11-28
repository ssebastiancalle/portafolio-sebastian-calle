export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { abs } from "@/lib/site";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Portfolio",
  description:
    "Explore Sebastian Calle's fashion, portrait, and editorial photography portfolio. Commercial and artistic work spanning Buenos Aires and Barcelona.",
  openGraph: {
    title: "Photography Portfolio | Sebastian Calle",
    description:
      "Explore Sebastian Calle's fashion, portrait, and editorial photography portfolio. Commercial and artistic work spanning Buenos Aires and Barcelona.",
    url: abs("/portfolio"),
  },
};
import PortfolioGrid from "@/components/PortfolioGrid";
import { getAlbums } from "@/lib/albums";
import { categories } from "@/data/categories";
import type { AlbumSlim } from "@/lib/types";

export default async function PortfolioPage() {
  const supabaseAlbums = await getAlbums();

  const albums: AlbumSlim[] = supabaseAlbums.length > 0
    ? supabaseAlbums
        .filter((a) => a.cover_url && (a.name || a.title))
        .map((a) => {
          // Buscamos la foto de portada por CUALQUIERA de sus URLs: si
          // cover_url quedo apuntando a una rendicion, comparar solo contra
          // p.url no la encuentra, el ratio queda undefined y antes eso
          // significaba recortar la foto dentro de una caja apaisada fija.
          const coverPhoto = a.photos?.find(
            (p) =>
              p.url === a.cover_url ||
              (p.url_md && p.url_md === a.cover_url) ||
              (p.url_sm && p.url_sm === a.cover_url),
          );
          // Sin width/height reales dejamos undefined a proposito: la grilla
          // muestra la imagen con su proporcion natural en vez de recortarla.
          const coverAspectRatio =
            coverPhoto?.width && coverPhoto?.height
              ? coverPhoto.width / coverPhoto.height
              : undefined;
          return {
            id: a.slug,
            label: (a.name || a.title)!,
            coverUrl: a.cover_url!,
            coverUrlSm: a.cover_url_sm ?? undefined,
            coverUrlMd: a.cover_url_md ?? undefined,
            photoCount: a.photos?.length ?? 0,
            coverAspectRatio,
          };
        })
    : categories.map((c) => ({
        id: c.id,
        label: c.label,
        coverUrl: c.photos[0].url,
        photoCount: c.photos.length,
      }));

  return (
    <>
      <Header />
      <PortfolioGrid albums={albums} />
    </>
  );
}
