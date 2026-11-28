#!/usr/bin/env node
/**
 * Backfill de rendiciones para las fotos que ya estaban subidas.
 *
 * Por cada foto sin url_md: baja la full de Supabase, genera 1280px y 480px
 * con sharp, las sube al mismo bucket y actualiza las columnas de la base.
 * Después hace lo mismo con el cover de cada álbum.
 *
 * ES IDEMPOTENTE: si lo cortás a la mitad, volvés a correrlo y sigue donde
 * quedó. Sólo toca filas con url_md NULL. NO BORRA NADA.
 *
 * CÓMO CORRERLO (desde la raíz del repo):
 *   node --env-file=.env.local scripts/backfill-renditions.mjs --dry-run
 *   node --env-file=.env.local scripts/backfill-renditions.mjs
 */

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const BUCKET = "Albumes";
const WIDTHS = { md: 1280, sm: 480 };
const QUALITY = { md: 82, sm: 78 };
const CACHE_CONTROL = "31536000";
const CONCURRENCY = 4;

const DRY_RUN = process.argv.includes("--dry-run");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.");
  console.error("Probá: node --env-file=.env.local scripts/backfill-renditions.mjs --dry-run");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

function storagePathFromUrl(publicUrl) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = publicUrl.indexOf(marker);
  if (i === -1) return null;
  return decodeURIComponent(publicUrl.slice(i + marker.length));
}

function renditionPaths(fullPath) {
  const base = fullPath.replace(/\.webp$/i, "");
  return { md: `${base}_md.webp`, sm: `${base}_sm.webp` };
}

async function makeRendition(sourceBuffer, destPath, width, quality) {
  const out = await sharp(sourceBuffer)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  const { error } = await db.storage
    .from(BUCKET)
    .upload(destPath, out, {
      contentType: "image/webp",
      cacheControl: CACHE_CONTROL,
      upsert: true,
    });

  if (error) throw new Error(`upload ${destPath}: ${error.message}`);

  const { data } = db.storage.from(BUCKET).getPublicUrl(destPath);
  return { url: data.publicUrl, bytes: out.length };
}

async function processOne(fullUrl) {
  const path = storagePathFromUrl(fullUrl);
  if (!path) throw new Error(`URL fuera del bucket ${BUCKET}: ${fullUrl}`);

  const { data: blob, error } = await db.storage.from(BUCKET).download(path);
  if (error) throw new Error(`download ${path}: ${error.message}`);

  const source = Buffer.from(await blob.arrayBuffer());
  const paths = renditionPaths(path);

  const md = await makeRendition(source, paths.md, WIDTHS.md, QUALITY.md);
  const sm = await makeRendition(source, paths.sm, WIDTHS.sm, QUALITY.sm);

  return { md, sm, sourceBytes: source.length };
}

async function pool(items, limit, worker) {
  let i = 0;
  const results = [];
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  console.log(DRY_RUN ? "== DRY RUN: no escribe nada ==\n" : "== BACKFILL ==\n");

  const { data: photos, error: pErr } = await db
    .from("photos")
    .select("id, url, url_sm, url_md")
    .is("url_md", null)
    .not("url", "is", null);
  if (pErr) throw new Error(`leer photos: ${pErr.message}`);

  const { data: albums, error: aErr } = await db
    .from("albums")
    .select("id, cover_url, cover_url_sm, cover_url_md")
    .is("cover_url_md", null)
    .not("cover_url", "is", null);
  if (aErr) throw new Error(`leer albums: ${aErr.message}`);

  console.log(`Fotos a procesar:   ${photos.length}`);
  console.log(`Covers a procesar:  ${albums.length}\n`);

  if (DRY_RUN) {
    console.log("Nada escrito. Sacá --dry-run para ejecutarlo de verdad.");
    return;
  }
  if (photos.length === 0 && albums.length === 0) {
    console.log("Todo al día. Nada que hacer.");
    return;
  }

  let ok = 0, failed = 0, savedBytes = 0;

  await pool(photos, CONCURRENCY, async (photo, n) => {
    try {
      const r = await processOne(photo.url);
      const { error } = await db
        .from("photos")
        .update({ url_md: r.md.url, url_sm: r.sm.url })
        .eq("id", photo.id);
      if (error) throw new Error(`update photos: ${error.message}`);
      ok++;
      savedBytes += r.sourceBytes - r.sm.bytes;
      console.log(
        `  [${n + 1}/${photos.length}] ok  ${(r.sourceBytes / 1024).toFixed(0)}KB ` +
        `-> md ${(r.md.bytes / 1024).toFixed(0)}KB, sm ${(r.sm.bytes / 1024).toFixed(0)}KB`
      );
    } catch (err) {
      failed++;
      console.error(`  [${n + 1}/${photos.length}] FALLO ${photo.id}: ${err.message}`);
    }
  });

  await pool(albums, CONCURRENCY, async (album, n) => {
    try {
      const r = await processOne(album.cover_url);
      const { error } = await db
        .from("albums")
        .update({ cover_url_md: r.md.url, cover_url_sm: r.sm.url })
        .eq("id", album.id);
      if (error) throw new Error(`update albums: ${error.message}`);
      ok++;
      console.log(`  cover [${n + 1}/${albums.length}] ok`);
    } catch (err) {
      failed++;
      console.error(`  cover [${n + 1}/${albums.length}] FALLO ${album.id}: ${err.message}`);
    }
  });

  console.log(`\nListo. ok=${ok} fallidos=${failed}`);
  console.log(`Ahorro estimado por carga de grilla: ~${(savedBytes / 1024 / 1024).toFixed(1)} MB`);
  if (failed > 0) {
    console.log("Volvé a correrlo: sólo reintenta lo que quedó en NULL.");
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\nError fatal:", err.message);
  process.exit(1);
});
