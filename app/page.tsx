export const dynamic = "force-dynamic";

import Header from "@/components/Header";
import HomeCarousel from "@/components/HomeCarousel";
import { getAlbums } from "@/lib/albums";
import imageLoader from "@/lib/image-loader";
import type { AlbumSlim } from "@/lib/types";

export default async function Home() {
  const supabaseAlbums = await getAlbums();

  const albums: AlbumSlim[] = supabaseAlbums.length > 0
    ? supabaseAlbums
        .filter((a) => a.cover_url && (a.name || a.title))
        .map((a) => ({
          id: a.slug,
          label: a.name || a.title,
          coverUrl: a.cover_url!,
          coverUrlSm: a.cover_url_sm ?? undefined,
          coverUrlMd: a.cover_url_md ?? undefined,
          photoCount: a.photos?.length ?? 0,
        }))
    : [];

  // Precargamos la misma rendición que va a pedir el carousel (md).
  const first = albums[0];
  const firstCover = first ? (first.coverUrlMd ?? first.coverUrl) : undefined;

  return (
    <>
      {firstCover && (
        <link
          rel="preload"
          as="image"
          href={imageLoader({ src: firstCover, width: 828, quality: 75 })}
          fetchPriority="high"
        />
      )}
      <Header />
      <HomeCarousel albums={albums.length > 0 ? albums : undefined} />
    </>
  );
}
