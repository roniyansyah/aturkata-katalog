import { NextRequest, NextResponse } from "next/server";
import {
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { isValidWhatsappNumber, normalizeWhatsappNumber } from "@/lib/format";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  authenticateUserAccount,
  registerUserAccount,
  upsertGoogleUserAccount,
} from "@/lib/store";
import type { UserSession } from "@/types/catalog";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  return NextResponse.json({ user: session });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    email?: string;
    password?: string;
    mode?:
      | "login"
      | "register"
      | "google-callback"
      | "google-preview"
      | "demo-admin"
      | "demo-user";
    fullName?: string;
    whatsapp?: string;
    accessToken?: string;
  };

  let session: UserSession | null = null;

  if (body.mode === "demo-admin") {
    session = {
      id: "admin-owner-01",
      email: "admin@aturkata.my.id",
      full_name: "Roniyansyah (Admin)",
      whatsapp: "6281234567890",
      role: "admin",
      auth_provider: "email",
    };
  } else if (body.mode === "demo-user") {
    session = {
      id: "user-client-01",
      email: "nadia@kreatiflokal.id",
      full_name: "Nadia Kusuma",
      whatsapp: "6281344556677",
      role: "user",
      auth_provider: "email",
    };
  } else if (body.mode === "google-preview") {
    const email = (body.email || "pengguna.google@gmail.com")
      .trim()
      .toLowerCase();
    session = upsertGoogleUserAccount({
      email,
      fullName: body.fullName || "Akun Google",
      whatsapp: body.whatsapp || "",
    });
  } else if (body.mode === "google-callback") {
    const token = body.accessToken?.trim();
    if (!token) {
      return NextResponse.json(
        { error: "Token otentikasi Google tidak ditemukan." },
        { status: 400 }
      );
    }

    const supa = createSupabaseAdminClient();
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

    let role: "user" | "admin" =
      data.user.email === "admin@aturkata.my.id" ||
      data.user.email === "roniyronron@gmail.com"
        ? "admin"
        : "user";
    let phone = "";
    let fullName =
      (data.user.user_metadata?.full_name as string | undefined) ||
      (data.user.user_metadata?.name as string | undefined) ||
      data.user.email.split("@")[0];

    try {
      const { data: profile } = await supa
        .from("profiles")
        .select("full_name, phone, role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile) {
        if (profile.role === "admin") role = "admin";
        if (profile.phone) phone = profile.phone;
        if (profile.full_name) fullName = profile.full_name;
      }
    } catch {
      // ignore if profiles table not yet created
    }

    const localSynced = upsertGoogleUserAccount({
      id: data.user.id,
      email: data.user.email,
      fullName,
      whatsapp: phone,
    });
    session = {
      ...localSynced,
      role,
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
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Alamat email tidak valid." },
        { status: 400 }
      );
    }
    if (!whatsapp || !isValidWhatsappNumber(whatsapp)) {
      return NextResponse.json(
        { error: "Nomor WhatsApp tidak valid. Gunakan format 08... atau 628..." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter." },
        { status: 400 }
      );
    }

    const supa = createSupabaseAdminClient();
    if (supa) {
      try {
        await supa.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              phone: normalizeWhatsappNumber(whatsapp),
            },
          },
        });
      } catch {
        // continue with local user persistence fallback
      }
    }

    const reg = registerUserAccount({
      fullName,
      email,
      whatsapp,
      password,
    });
    if (reg.error || !reg.user) {
      return NextResponse.json(
        { error: reg.error || "Gagal mendaftarkan akun." },
        { status: 400 }
      );
    }
    session = reg.user;
  } else {
    // Login mode (Email & Password only)
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    const supa = createSupabaseAdminClient();
    if (supa) {
      try {
        const { data, error } = await supa.auth.signInWithPassword({
          email,
          password,
        });
        if (!error && data.user) {
          let role: "user" | "admin" =
            email === "admin@aturkata.my.id" || email === "roniyronron@gmail.com"
              ? "admin"
              : "user";
          let fullName =
            (data.user.user_metadata?.full_name as string | undefined) ||
            email.split("@")[0];
          let phone =
            (data.user.user_metadata?.phone as string | undefined) || "";

          try {
            const { data: profile } = await supa
              .from("profiles")
              .select("full_name, phone, role")
              .eq("id", data.user.id)
              .maybeSingle();
            if (profile) {
              if (profile.role === "admin") role = "admin";
              if (profile.full_name) fullName = profile.full_name;
              if (profile.phone) phone = profile.phone;
            }
          } catch {
            // profiles table optional until migrated
          }

          session = {
            id: data.user.id,
            email: data.user.email || email,
            full_name: fullName,
            whatsapp: normalizeWhatsappNumber(phone),
            role,
            auth_provider: "email",
          };
        }
      } catch {
        // Fallback to local user auth
      }
    }

    if (!session) {
      const authRes = authenticateUserAccount({ email, password });
      if (authRes.error || !authRes.user) {
        return NextResponse.json(
          { error: authRes.error || "Email atau kata sandi salah." },
          { status: 401 }
        );
      }
      session = authRes.user;
    }
  }

  const token = signSessionToken(session);
  const res = NextResponse.json({ user: session });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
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
