import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  adminCreateSupabaseUser,
  adminDeleteSupabaseUser,
  adminUpdateSupabaseUser,
  listSupabaseAdminUsers,
} from "@/lib/supabase/sync";
import { getSupabaseServerConfig } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }
  const result = await listSupabaseAdminUsers();
  const cfg = getSupabaseServerConfig();
  if (result.error) {
    return NextResponse.json(
      { users: [], dbWriteReady: cfg.hasSecret, error: result.error },
      { status: result.status || 500 }
    );
  }
  return NextResponse.json({ users: result.users, dbWriteReady: cfg.hasSecret });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = (await req.json()) as {
    fullName?: string;
    email?: string;
    whatsapp?: string;
    role?: "user" | "admin";
    password?: string;
  };

  if (!body.fullName || !body.email || !body.password) {
    return NextResponse.json(
      { error: "Nama lengkap, email, dan password wajib diisi." },
      { status: 400 }
    );
  }

  const result = await adminCreateSupabaseUser({
    fullName: body.fullName,
    email: body.email,
    whatsapp: body.whatsapp || "",
    role: body.role === "admin" ? "admin" : "user",
    password: body.password,
  });

  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({ user: result.user });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = (await req.json()) as {
    id?: string;
    fullName?: string;
    email?: string;
    whatsapp?: string;
    role?: "user" | "admin";
    newPassword?: string;
  };

  if (!body.id) {
    return NextResponse.json(
      { error: "ID pengguna wajib disertakan." },
      { status: 400 }
    );
  }

  const result = await adminUpdateSupabaseUser({
    id: body.id,
    fullName: body.fullName,
    email: body.email,
    whatsapp: body.whatsapp,
    role: body.role,
    newPassword: body.newPassword,
  });

  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({ user: result.user });
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const idFromQuery = req.nextUrl.searchParams.get("id");
  let id = idFromQuery;
  if (!id) {
    try {
      const body = (await req.json()) as { id?: string };
      id = body.id || null;
    } catch {
      id = null;
    }
  }

  if (!id) {
    return NextResponse.json(
      { error: "ID pengguna wajib disertakan." },
      { status: 400 }
    );
  }

  const result = await adminDeleteSupabaseUser(id, session.id);
  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({ deleted: true });
}
