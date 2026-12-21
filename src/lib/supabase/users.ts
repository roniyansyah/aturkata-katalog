import type {
  AdminUserView,
  PasswordResetRequest,
  ResetRequestStatus,
  UserRole,
} from "@/types/catalog";
import {
  createSupabaseAdminClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { normalizeWhatsappNumber } from "@/lib/format";
import { isUuid, normalizeResetRequestRow } from "@/lib/supabase/shared";

export async function listSupabaseAdminUsers(): Promise<{
  users: AdminUserView[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { users: [], error: MISSING_SECRET_ERROR, status: 503 };

  const [
    { data: authResp, error: authErr },
    { data: profiles },
    { data: orders },
  ] = await Promise.all([
    client.auth.admin.listUsers({ perPage: 200 }),
    client.from("profiles").select("*"),
    client.from("orders").select("user_id"),
  ]);

  if (authErr) return { users: [], error: authErr.message, status: 500 };

  const profileMap = new Map<string, Record<string, unknown>>();
  for (const p of profiles || []) {
    profileMap.set(String(p.id), p as Record<string, unknown>);
  }

  const orderCountMap = new Map<string, number>();
  for (const o of orders || []) {
    if (!o.user_id) continue;
    const uid = String(o.user_id);
    orderCountMap.set(uid, (orderCountMap.get(uid) || 0) + 1);
  }

  const users: AdminUserView[] = (authResp?.users || []).map((u) => {
    const prof = profileMap.get(u.id);
    const provider =
      u.app_metadata?.provider === "google" ? "google" : "email";
    return {
      id: u.id,
      email: u.email || "",
      full_name: String(
        prof?.full_name ||
          u.user_metadata?.full_name ||
          u.user_metadata?.name ||
          (u.email ? u.email.split("@")[0] : "Pengguna")
      ),
      whatsapp: String(prof?.phone || u.user_metadata?.phone || ""),
      role: prof?.role === "admin" ? "admin" : "user",
      auth_provider: provider,
      has_password: provider === "email",
      orders_count: orderCountMap.get(u.id) || 0,
      created_at: u.created_at,
    };
  });

  users.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return { users };
}

export async function adminCreateSupabaseUser(params: {
  fullName: string;
  email: string;
  whatsapp: string;
  role: UserRole;
  password: string;
}): Promise<{ user?: AdminUserView; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPhone = normalizeWhatsappNumber(params.whatsapp || "");

  const { data, error } = await client.auth.admin.createUser({
    email: cleanEmail,
    password: params.password,
    email_confirm: true,
    user_metadata: {
      full_name: params.fullName.trim(),
      phone: cleanPhone,
    },
  });

  if (error || !data.user) {
    return { error: error?.message || "Gagal membuat akun.", status: 400 };
  }

  await client.from("profiles").upsert({
    id: data.user.id,
    full_name: params.fullName.trim(),
    phone: cleanPhone,
    role: params.role === "admin" ? "admin" : "user",
    updated_at: new Date().toISOString(),
  });

  return {
    user: {
      id: data.user.id,
      email: data.user.email || cleanEmail,
      full_name: params.fullName.trim(),
      whatsapp: cleanPhone,
      role: params.role === "admin" ? "admin" : "user",
      auth_provider: "email",
      has_password: true,
      orders_count: 0,
      created_at: data.user.created_at,
    },
  };
}

export async function adminUpdateSupabaseUser(params: {
  id: string;
  fullName?: string;
  email?: string;
  whatsapp?: string;
  role?: UserRole;
  newPassword?: string;
}): Promise<{ user?: AdminUserView; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(params.id))
    return { error: "ID pengguna tidak valid.", status: 400 };

  const authPatch: Record<string, unknown> = {};
  if (params.email?.trim()) authPatch.email = params.email.trim().toLowerCase();
  if (params.newPassword) {
    if (params.newPassword.length < 6) {
      return { error: "Password baru minimal 6 karakter.", status: 400 };
    }
    authPatch.password = params.newPassword;
  }

  if (Object.keys(authPatch).length > 0) {
    const { error: authErr } = await client.auth.admin.updateUserById(
      params.id,
      authPatch
    );
    if (authErr) return { error: authErr.message, status: 400 };
  }

  const { data: existingProf } = await client
    .from("profiles")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  const nextProf = {
    id: params.id,
    full_name:
      params.fullName !== undefined
        ? params.fullName.trim()
        : String(existingProf?.full_name || ""),
    phone:
      params.whatsapp !== undefined
        ? normalizeWhatsappNumber(params.whatsapp)
        : String(existingProf?.phone || ""),
    role:
      params.role === "admin" || params.role === "user"
        ? params.role
        : existingProf?.role === "admin"
        ? "admin"
        : "user",
    updated_at: new Date().toISOString(),
  };

  await client.from("profiles").upsert(nextProf);

  const list = await listSupabaseAdminUsers();
  const updated = list.users.find((u) => u.id === params.id);
  return { user: updated };
}

export async function adminDeleteSupabaseUser(
  id: string,
  currentAdminId: string
): Promise<{ deleted?: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (id === currentAdminId) {
    return {
      error: "Anda tidak dapat menghapus akun admin yang sedang dipakai.",
      status: 400,
    };
  }
  if (!isUuid(id)) return { error: "ID pengguna tidak valid.", status: 400 };

  const { error } = await client.auth.admin.deleteUser(id);
  if (error) return { error: error.message, status: 400 };
  return { deleted: true };
}

export async function listSupabaseResetRequests(): Promise<{
  requests: PasswordResetRequest[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client)
    return { requests: [], error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("password_reset_requests")
    .select("*")
    .order("requested_at", { ascending: false });

  if (error) return { requests: [], error: error.message, status: 500 };
  return {
    requests: (data || []).map((r) =>
      normalizeResetRequestRow(r as Record<string, unknown>)
    ),
  };
}

export async function createSupabaseResetRequest(params: {
  userId: string;
  email: string;
  name: string;
  whatsapp: string;
  note?: string;
}): Promise<{
  request?: PasswordResetRequest;
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("password_reset_requests")
    .insert({
      user_id: isUuid(params.userId) ? params.userId : null,
      user_email: params.email,
      user_name: params.name,
      user_whatsapp: params.whatsapp || "",
      note: params.note?.trim() || null,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal menyimpan permintaan reset password.",
      status: 500,
    };
  }
  return {
    request: normalizeResetRequestRow(data as Record<string, unknown>),
  };
}

export async function updateSupabaseResetRequestStatus(params: {
  id: string;
  status: ResetRequestStatus;
  newPassword?: string;
}): Promise<{
  request?: PasswordResetRequest;
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(params.id))
    return { error: "ID permintaan tidak valid.", status: 400 };

  const { data: existing } = await client
    .from("password_reset_requests")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing) {
    return { error: "Permintaan reset password tidak ditemukan.", status: 404 };
  }

  if (params.status === "resolved" && params.newPassword) {
    if (params.newPassword.length < 6) {
      return { error: "Password baru minimal 6 karakter.", status: 400 };
    }
    if (existing.user_id) {
      const { error: authErr } = await client.auth.admin.updateUserById(
        String(existing.user_id),
        { password: params.newPassword }
      );
      if (authErr) return { error: authErr.message, status: 400 };
    }
  }

  const { data, error } = await client
    .from("password_reset_requests")
    .update({
      status: params.status,
      resolved_at: params.status === "pending" ? null : new Date().toISOString(),
    })
    .eq("id", params.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal memperbarui status permintaan.",
      status: 500,
    };
  }
  return {
    request: normalizeResetRequestRow(data as Record<string, unknown>),
  };
}
