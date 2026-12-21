import { NextRequest, NextResponse } from "next/server";
import {
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { isValidWhatsappNumber, normalizeWhatsappNumber } from "@/lib/format";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  createSupabaseAdminClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import type { UserSession } from "@/types/catalog";

function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") || "";
  if (proto.split(",")[0].trim() === "https") return true;
  return req.nextUrl.protocol === "https:";
}

export async function PATCH(req: NextRequest) {
  const limited = enforceRateLimit(req, "auth-profile", {
    limit: 20,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as { whatsapp?: string };
  const rawWhatsapp = String(body.whatsapp || "").trim();

  if (!rawWhatsapp || !isValidWhatsappNumber(rawWhatsapp)) {
    return NextResponse.json(
      {
        error: "Nomor WhatsApp tidak valid. Gunakan format 08... atau 628...",
      },
      { status: 400 }
    );
  }

  const cleanPhone = normalizeWhatsappNumber(rawWhatsapp);
  const client = createSupabaseAdminClient();
  if (!client) {
    return NextResponse.json({ error: MISSING_SECRET_ERROR }, { status: 503 });
  }

  const { error: profileErr } = await client.from("profiles").upsert({
    id: session.id,
    full_name: session.full_name,
    phone: cleanPhone,
    role: session.role,
    updated_at: new Date().toISOString(),
  });

  if (profileErr) {
    return NextResponse.json(
      { error: profileErr.message || "Gagal menyimpan nomor WhatsApp." },
      { status: 500 }
    );
  }

  try {
    const { data: existingAuth } = await client.auth.admin.getUserById(
      session.id
    );
    await client.auth.admin.updateUserById(session.id, {
      user_metadata: {
        ...(existingAuth.user?.user_metadata || {}),
        phone: cleanPhone,
      },
    });
  } catch {
    // Non-fatal: profiles.phone is already updated as source of truth
  }

  const updatedSession: UserSession = {
    ...session,
    whatsapp: cleanPhone,
  };

  const token = signSessionToken(updatedSession);
  const res = NextResponse.json({ user: updatedSession });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
