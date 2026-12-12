import { NextRequest, NextResponse } from "next/server";
import { getStoreSettings, updateStoreSettings } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";
import {
  fetchSupabaseCatalog,
  updateSupabaseSettings,
} from "@/lib/supabase/sync";

export async function GET() {
  const supa = await fetchSupabaseCatalog(false);
  return NextResponse.json({ settings: supa.settings ?? getStoreSettings() });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  const updated = updateStoreSettings(body);
  await updateSupabaseSettings(updated);
  return NextResponse.json({ settings: updated });
}
