import { NextRequest, NextResponse } from "next/server";
import {
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { normalizeWhatsappNumber } from "@/lib/format";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { UserSession } from "@/types/catalog";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  return NextResponse.json({ user: session });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    email?: string;
    password?: string;
    mode?: "login" | "demo-admin" | "demo-user";
    fullName?: string;
    whatsapp?: string;
  };

  let session: UserSession | null = null;

  if (body.mode === "demo-admin") {
    session = {
      id: "admin-owner-01",
      email: "admin@aturkata.my.id",
      full_name: "Roniyansyah (Admin)",
      whatsapp: "6281234567890",
      role: "admin",
    };
  } else if (body.mode === "demo-user") {
    session = {
      id: "user-client-01",
      email: "nadia@kreatiflokal.id",
      full_name: "Nadia Kusuma",
      whatsapp: "6281344556677",
      role: "user",
    };
  } else {
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan kata sandi wajib diisi." },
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
          const { data: profile } = await supa
            .from("profiles")
            .select("full_name, phone, role")
            .eq("id", data.user.id)
            .maybeSingle();

          session = {
            id: data.user.id,
            email: data.user.email || email,
            full_name:
              profile?.full_name ||
              body.fullName?.trim() ||
              email.split("@")[0],
            whatsapp: normalizeWhatsappNumber(
              profile?.phone || body.whatsapp || "6281344556677"
            ),
            role: profile?.role === "admin" ? "admin" : "user",
          };
        }
      } catch {
        // Fallback to local session if Supabase Auth/profiles not yet provisioned
      }
    }

    if (!session) {
      const isAdminEmail =
        email === "admin@aturkata.my.id" || email === "roniyronron@gmail.com";

      if (isAdminEmail && password.length < 4) {
        return NextResponse.json(
          { error: "Kata sandi tidak valid." },
          { status: 401 }
        );
      }

      session = {
        id: isAdminEmail
          ? "admin-owner-01"
          : `user-${Buffer.from(email).toString("hex").slice(0, 8)}`,
        email,
        full_name:
          body.fullName?.trim() ||
          (isAdminEmail ? "Admin AturKata" : email.split("@")[0]),
        whatsapp: normalizeWhatsappNumber(body.whatsapp || "6281344556677"),
        role: isAdminEmail ? "admin" : "user",
      };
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
