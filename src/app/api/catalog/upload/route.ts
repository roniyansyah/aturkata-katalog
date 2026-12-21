import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  createSupabaseAdminClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const client = createSupabaseAdminClient();
  if (!client) {
    return NextResponse.json({ error: MISSING_SECRET_ERROR }, { status: 503 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    dataUrl?: string;
    fileName?: string;
  };

  const dataUrl = (body.dataUrl || "").trim();
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    return NextResponse.json(
      { error: "Format gambar tidak valid. Pilih file JPG, PNG, WebP, atau GIF." },
      { status: 400 }
    );
  }

  const mimeType = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mimeType];
  if (!ext) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, WebP, atau GIF." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar maksimal 5 MB." },
      { status: 400 }
    );
  }

  const cleanBase = (body.fileName || "produk")
    .replace(/\.[^/.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "produk";

  const path = `items/${Date.now()}-${cleanBase}.${ext}`;

  const { error: uploadErr } = await client.storage
    .from("catalog-assets")
    .upload(path, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Gagal mengunggah gambar ke Storage: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const { data } = client.storage.from("catalog-assets").getPublicUrl(path);
  return NextResponse.json({
    path,
    url: data.publicUrl,
  });
}
