import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  createSupabaseResetRequest,
  listSupabaseResetRequests,
  updateSupabaseResetRequestStatus,
} from "@/lib/supabase/sync";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { ResetRequestStatus } from "@/types/catalog";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }
  const result = await listSupabaseResetRequests();
  if (result.error) {
    return NextResponse.json(
      { requests: [], error: result.error },
      { status: result.status || 500 }
    );
  }
  return NextResponse.json({ requests: result.requests });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu untuk mengajukan reset password." },
      { status: 401 }
    );
  }

  const limited = enforceRateLimit(req, "reset-password", {
    limit: 5,
    windowMs: 5 * 60_000,
    identifier: session.id,
  });
  if (limited) return limited;

  let note = "";
  try {
    const body = (await req.json()) as { note?: string };
    note = body.note || "";
  } catch {
    note = "";
  }

  const result = await createSupabaseResetRequest({
    userId: session.id,
    email: session.email,
    name: session.full_name,
    whatsapp: session.whatsapp,
    note,
  });

  if (result.error || !result.request) {
    return NextResponse.json(
      { error: result.error || "Gagal mengirim permintaan reset password." },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({ request: result.request });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = (await req.json()) as {
    id?: string;
    status?: ResetRequestStatus;
    newPassword?: string;
  };

  if (!body.id || !body.status) {
    return NextResponse.json(
      { error: "ID permintaan dan status wajib diisi." },
      { status: 400 }
    );
  }

  const result = await updateSupabaseResetRequestStatus({
    id: body.id,
    status: body.status,
    newPassword: body.newPassword,
  });

  if (result.error || !result.request) {
    return NextResponse.json(
      { error: result.error || "Permintaan reset password tidak ditemukan." },
      { status: result.status || 404 }
    );
  }

  return NextResponse.json({ request: result.request });
}
