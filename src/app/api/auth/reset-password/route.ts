import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  createPasswordResetRequest,
  listPasswordResetRequests,
  updatePasswordResetRequestStatus,
} from "@/lib/store";
import type { ResetRequestStatus } from "@/types/catalog";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }
  return NextResponse.json({ requests: listPasswordResetRequests() });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu untuk mengajukan reset password." },
      { status: 401 }
    );
  }

  let note = "";
  try {
    const body = (await req.json()) as { note?: string };
    note = body.note || "";
  } catch {
    note = "";
  }

  const requestItem = createPasswordResetRequest({
    user: session,
    note,
  });

  return NextResponse.json({ request: requestItem });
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

  const updated = updatePasswordResetRequestStatus({
    id: body.id,
    status: body.status,
    newPassword: body.newPassword,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Permintaan reset password tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ request: updated });
}
