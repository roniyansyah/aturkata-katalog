import { NextRequest, NextResponse } from "next/server";
import { deleteVoucher, listVouchers, upsertVoucher } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }
  return NextResponse.json({ vouchers: listVouchers() });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const body = await req.json();
  if (!body.code) {
    return NextResponse.json(
      { error: "Kode voucher wajib diisi." },
      { status: 400 }
    );
  }

  const voucher = upsertVoucher(body);
  return NextResponse.json({ voucher });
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

  const voucher = upsertVoucher(body);
  return NextResponse.json({ voucher });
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

  const removed = deleteVoucher(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Voucher tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ deleted: true });
}
