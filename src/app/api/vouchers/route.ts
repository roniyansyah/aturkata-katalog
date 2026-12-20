import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import {
  deleteSupabaseVoucher,
  listSupabaseVouchers,
  upsertSupabaseVoucher,
} from "@/lib/supabase/sync";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }
  const result = await listSupabaseVouchers();
  if (result.error) {
    return NextResponse.json(
      { vouchers: [], error: result.error },
      { status: result.status || 500 }
    );
  }
  return NextResponse.json({ vouchers: result.vouchers });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  const result = await upsertSupabaseVoucher({
    ...body,
    code: String(body.code || ""),
  });
  if (result.error || !result.voucher) {
    return NextResponse.json(
      { error: result.error || "Gagal membuat voucher." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ voucher: result.voucher });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  if (!body.id || !body.code) {
    return NextResponse.json(
      { error: "ID dan kode voucher wajib diisi." },
      { status: 400 }
    );
  }

  const result = await upsertSupabaseVoucher({
    ...body,
    code: String(body.code || ""),
  });
  if (result.error || !result.voucher) {
    return NextResponse.json(
      { error: result.error || "Gagal memperbarui voucher." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ voucher: result.voucher });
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

  const result = await deleteSupabaseVoucher(id);
  if (result.error || !result.deleted) {
    return NextResponse.json(
      { error: result.error || "Gagal menghapus voucher." },
      { status: result.status || 400 }
    );
  }
  return NextResponse.json({ deleted: true });
}
