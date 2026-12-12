import { NextRequest, NextResponse } from "next/server";
import {
  deleteItem,
  getStoreSettings,
  listItems,
  upsertItem,
} from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";
import {
  fetchSupabaseCatalog,
  upsertSupabaseItem,
} from "@/lib/supabase/sync";

export async function GET(req: NextRequest) {
  const includeInactive =
    req.nextUrl.searchParams.get("all") === "1" &&
    getSessionFromRequest(req)?.role === "admin";

  const supa = await fetchSupabaseCatalog(includeInactive);
  const items = supa.items ?? listItems(includeInactive);
  const settings = supa.settings ?? getStoreSettings();
  return NextResponse.json({ items, settings });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  if (!body.name || !body.category) {
    return NextResponse.json(
      { error: "Nama dan kategori item wajib diisi." },
      { status: 400 }
    );
  }

  const item = upsertItem(body);
  await upsertSupabaseItem(item);
  return NextResponse.json({ item });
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

  const item = upsertItem(body);
  await upsertSupabaseItem(item);
  return NextResponse.json({ item });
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

  const removed = deleteItem(id);
  if (!removed) {
    return NextResponse.json({ error: "Item tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
