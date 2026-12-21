import { NextRequest, NextResponse } from "next/server";
import {
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { isValidWhatsappNumber, normalizeWhatsappNumber } from "@/lib/format";
import {
  createSupabaseAdminClient,
  createSupabasePublicServerClient,
  createSupabaseUserServerClient,
} from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { UserRole, UserSession } from "@/types/catalog";

function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") || "";
  if (proto.split(",")[0].trim() === "https") return true;
  return req.nextUrl.protocol === "https:";
}

async function resolveAndEnsureProfile(params: {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  accessToken?: string;
}): Promise<{ role: UserRole; fullName: string; phone: string }> {
  const db =
    createSupabaseAdminClient() ||
    (params.accessToken
      ? createSupabaseUserServerClient(params.accessToken)
      : null);

  let role: UserRole = "user";
  let fullName = params.fullName;
  let phone = normalizeWhatsappNumber(params.phone);

  if (!db) {
    return { role, fullName, phone };
  }

  try {
    const { data: existing } = await db
      .from("profiles")
      .select("full_name, phone, role")
      .eq("id", params.userId)
      .maybeSingle();

    if (existing) {
      role = existing.role === "admin" ? "admin" : "user";
      if (existing.full_name) fullName = String(existing.full_name);
      if (existing.phone) phone = normalizeWhatsappNumber(String(existing.phone));
    } else {
      await db.from("profiles").upsert({
        id: params.userId,
        full_name: fullName,
        phone,
        role: "user",
        updated_at: new Date().toISOString(),
      });
    }
  } catch {
    // Keep resolved defaults if RLS blocks profile write before schema update
  }

  return { role, fullName, phone };
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  return NextResponse.json({ user: session });
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, "auth", {
    limit: 15,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const body = (await req.json()) as {
    email?: string;
    password?: string;
    mode?: "login" | "register" | "google-callback";
    fullName?: string;
    whatsapp?: string;
    accessToken?: string;
  };

  let session: UserSession | null = null;

  if (body.mode === "google-callback") {
    const token = body.accessToken?.trim();
    if (!token) {
      return NextResponse.json(
        { error: "Token otentikasi Google tidak ditemukan." },
        { status: 400 }
      );
    }

    const supa =
      createSupabaseAdminClient() || createSupabasePublicServerClient();
    if (!supa) {
      return NextResponse.json(
        { error: "Konfigurasi Supabase belum tersedia." },
        { status: 500 }
      );
    }

    const { data, error } = await supa.auth.getUser(token);
    if (error || !data.user || !data.user.email) {
      return NextResponse.json(
        { error: "Gagal memverifikasi sesi Google Anda." },
        { status: 401 }
      );
    }

    const metaName =
      (data.user.user_metadata?.full_name as string | undefined) ||
      (data.user.user_metadata?.name as string | undefined) ||
      data.user.email.split("@")[0];
    const metaPhone =
      (data.user.user_metadata?.phone as string | undefined) || "";

    const profile = await resolveAndEnsureProfile({
      userId: data.user.id,
      email: data.user.email,
      fullName: metaName,
      phone: metaPhone,
      accessToken: token,
    });

    session = {
      id: data.user.id,
      email: data.user.email,
      full_name: profile.fullName,
      whatsapp: profile.phone,
      role: profile.role,
      auth_provider: "google",
    };
  } else if (body.mode === "register") {
    const fullName = (body.fullName || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const whatsapp = (body.whatsapp || "").trim();
    const password = body.password || "";

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi." },
        { status: 400 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Alamat email tidak valid." },
        { status: 400 }
      );
    }
    if (!whatsapp || !isValidWhatsappNumber(whatsapp)) {
      return NextResponse.json(
        {
          error:
            "Nomor WhatsApp tidak valid. Gunakan format 08... atau 628...",
        },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter." },
        { status: 400 }
      );
    }

    const supa = createSupabasePublicServerClient();
    if (!supa) {
      return NextResponse.json(
        { error: "Konfigurasi Supabase belum tersedia." },
        { status: 500 }
      );
    }

    const cleanPhone = normalizeWhatsappNumber(whatsapp);
    const { data, error } = await supa.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone: cleanPhone,
        },
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Gagal mendaftarkan akun di Supabase." },
        { status: 400 }
      );
    }

    await resolveAndEnsureProfile({
      userId: data.user.id,
      email: data.user.email || email,
      fullName,
      phone: cleanPhone,
      accessToken: data.session?.access_token,
    });

    if (!data.session) {
      return NextResponse.json(
        {
          error:
            "Pendaftaran berhasil! Silakan cek kotak masuk email Anda untuk verifikasi sebelum masuk.",
        },
        { status: 202 }
      );
    }

    session = {
      id: data.user.id,
      email: data.user.email || email,
      full_name: fullName,
      whatsapp: cleanPhone,
      role: "user",
      auth_provider: "email",
    };
  } else if (body.mode === "login" || !body.mode) {
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    const supa = createSupabasePublicServerClient();
    if (!supa) {
      return NextResponse.json(
        { error: "Konfigurasi Supabase belum tersedia." },
        { status: 500 }
      );
    }

    const { data, error } = await supa.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 }
      );
    }

    const metaName =
      (data.user.user_metadata?.full_name as string | undefined) ||
      (data.user.user_metadata?.name as string | undefined) ||
      email.split("@")[0];
    const metaPhone =
      (data.user.user_metadata?.phone as string | undefined) || "";

    const profile = await resolveAndEnsureProfile({
      userId: data.user.id,
      email: data.user.email || email,
      fullName: metaName,
      phone: metaPhone,
      accessToken: data.session?.access_token,
    });

    session = {
      id: data.user.id,
      email: data.user.email || email,
      full_name: profile.fullName,
      whatsapp: profile.phone,
      role: profile.role,
      auth_provider: "email",
    };
  } else {
    return NextResponse.json(
      { error: "Mode autentikasi tidak didukung." },
      { status: 400 }
    );
  }

  const token = signSessionToken(session);
  const res = NextResponse.json({ user: session });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
