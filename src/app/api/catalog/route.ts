import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  deleteSupabaseItem,
  fetchSupabaseCatalog,
  upsertSupabaseItem,
} from "@/lib/supabase/sync";

export async function GET(req: NextRequest) {
  const includeInactive =
    req.nextUrl.searchParams.get("all") === "1" &&
    getSessionFromRequest(req)?.role === "admin";

  const { items, settings, error } = await fetchSupabaseCatalog(includeInactive);
  if (error) {
    return NextResponse.json({ items, settings, error }, { status: 500 });
  }
  return NextResponse.json({ items, settings });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  const result = await upsertSupabaseItem({
    ...body,
    name: String(body.name || ""),
    category: String(body.category || ""),
  });

  if (result.error || !result.item) {
    return NextResponse.json(
      { error: result.error || "Gagal menyimpan item." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ item: result.item });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  if (!body.id || !body.name) {
    return NextResponse.json(
      { error: "ID dan nama item wajib diisi." },
      { status: 400 }
    );
  }

  const result = await upsertSupabaseItem({
    ...body,
    name: String(body.name || ""),
    category: String(body.category || ""),
  });

  if (result.error || !result.item) {
    return NextResponse.json(
      { error: result.error || "Gagal memperbarui item." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ item: result.item });
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Parameter id wajib." }, { status: 400 });
  }

  const result = await deleteSupabaseItem(id);
  if (result.error || !result.deleted) {
    return NextResponse.json(
      { error: result.error || "Gagal menghapus item." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ deleted: true });
}
