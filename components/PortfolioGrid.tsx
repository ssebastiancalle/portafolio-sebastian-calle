"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import type { AlbumSlim } from "@/lib/types";

export default function PortfolioGrid({ albums }: { albums: AlbumSlim[] }) {
  return (
    <main className="min-h-screen pt-24 px-6 md:px-10 pb-16" style={{ background: "var(--bg)" }}>
      <h1 className="font-mono text-[10px] tracking-[0.35em] uppercase mb-8" style={{ color: "var(--text)" }}>
        Photography Portfolio
      </h1>
      <div className="[column-count:1] sm:[column-count:2] lg:[column-count:3] [column-gap:12px]">
        {albums.map((album, i) => (
          <AlbumCard key={album.id} album={album} index={i} />
        ))}
      </div>
    </main>
  );
}

// Anchos de la grilla: 1 columna en mobile, 2 en sm, 3 en lg.
// Tiene que coincidir con las clases column-count de arriba, si no el
// browser elige mal la rendicion.
const GRID_SIZES = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw";

function AlbumCard({ album, index }: { album: AlbumSlim; index: number }) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Si no sabemos la proporcion real de la portada NO forzamos una caja:
  // un 1.5 fijo (apaisado) recorta cualquier foto vertical. Sin ratio
  // dejamos que la imagen defina su propia altura y no se recorta nada.
  const ratio = album.coverAspectRatio;

  // srcset: que el browser elija segun ancho y densidad de pantalla.
  // Antes servíamos siempre la sm (480px) y en una grilla de escritorio
  // cada tarjeta mide 600-800px CSS (el doble en pantallas retina),
  // asi que se veia borrosa.
  const srcSet = [
    album.coverUrlSm && `${album.coverUrlSm} 480w`,
    album.coverUrlMd && `${album.coverUrlMd} 1280w`,
    album.coverUrl && `${album.coverUrl} 3200w`,
  ].filter(Boolean).join(", ");

  // src base para browsers sin srcset: la md, que es el punto medio.
  const src = album.coverUrlMd ?? album.coverUrl;

  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);

  const img = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      ref={imgRef}
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? GRID_SIZES : undefined}
      alt={album.label}
      className={ratio ? "absolute inset-0 w-full h-full object-cover" : "block w-full h-auto"}
      style={{ opacity: loaded ? 1 : 0, transition: "opacity 0.6s ease" }}
      loading={index < 4 ? "eager" : "lazy"}
      onLoad={() => setLoaded(true)}
    />
  );

  return (
    <div style={{ breakInside: "avoid", marginBottom: 12 }}>
      <Link href={`/album/${album.id}`} className="block w-full overflow-hidden group cursor-pointer">
        {ratio ? (
          <div style={{ position: "relative", paddingBottom: `${(1 / ratio) * 100}%` }}>
            {/* Skeleton */}
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ background: "var(--skeleton-bg, #1c1c1c)", opacity: loaded ? 0 : 1 }}
            />
            {img}
          </div>
        ) : (
          // Sin proporcion conocida: la imagen manda. Nada que recortar.
          <div style={{ position: "relative", background: loaded ? "transparent" : "var(--skeleton-bg, #1c1c1c)", minHeight: loaded ? 0 : 200 }}>
            {img}
          </div>
        )}
      </Link>
    </div>
  );
}
