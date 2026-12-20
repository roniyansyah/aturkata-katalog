import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  fetchSupabaseSettings,
  updateSupabaseSettings,
} from "@/lib/supabase/sync";

export async function GET() {
  const settings = await fetchSupabaseSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  const result = await updateSupabaseSettings(body);
  if (result.error || !result.settings) {
    return NextResponse.json(
      { error: result.error || "Gagal menyimpan pengaturan toko." },
      { status: result.status || 500 }
    );
  }
  return NextResponse.json({ settings: result.settings });
}
