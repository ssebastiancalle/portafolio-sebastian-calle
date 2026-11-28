import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { createClient } from "@/lib/supabase-server";
import { renditionFilenames } from "@/lib/renditions";

/**
 * Recibe las tres rendiciones de una foto en un solo request.
 *
 * El resize se hace en el BROWSER (browser-image-compression), no acá:
 * es gratis, no consume CPU de función serverless, y evita que las fotos
 * pasen por el optimizador de Vercel (que fue lo que reventó la cuota).
 *
 * Campos del FormData:
 *   photo     full 3200px  (obligatorio)
 *   photo_md  1280px       (opcional -> url_md queda null si falta)
 *   photo_sm  480px        (opcional -> url_sm queda null si falta)
 */

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const formData = await req.formData();
  const photo = formData.get("photo") as File | null;

  if (!photo) {
    return NextResponse.json({ error: "Falta la foto" }, { status: 400 });
  }

  const fileName = `${Date.now()}-${crypto.randomUUID()}.webp`;
  const names = renditionFilenames(fileName);

  async function put(file: File, name: string) {
    const buffer = await file.arrayBuffer();
    const { data, error } = await supabaseAdmin.storage
      .from("Albumes")
      .upload(name, buffer, {
        contentType: "image/webp",
        upsert: false,
        // Un año inmutable: el nombre lleva timestamp + uuid, así que el
        // contenido de una URL nunca cambia. Sin esto Supabase manda
        // max-age=3600 y los CDN revalidan cada hora al pedo.
        cacheControl: "31536000",
      });
    if (error) throw new Error(error.message);
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from("Albumes")
      .getPublicUrl(data.path);
    return { url: publicUrl, path: data.path };
  }

  // La full es obligatoria: si falla, falla todo el upload.
  let full: { url: string; path: string };
  try {
    full = await put(photo, fileName);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error al subir la foto";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  // Las rendiciones son best-effort. Si una falla, seguimos con null.
  const photoMd = formData.get("photo_md") as File | null;
  const photoSm = formData.get("photo_sm") as File | null;

  const [md, sm] = await Promise.all([
    photoMd ? put(photoMd, names.md).catch(() => null) : Promise.resolve(null),
    photoSm ? put(photoSm, names.sm).catch(() => null) : Promise.resolve(null),
  ]);

  return NextResponse.json({
    url: full.url,
    urlMd: md?.url ?? null,
    urlSm: sm?.url ?? null,
    storagePath: full.path,
    filename: fileName,
  });
}
