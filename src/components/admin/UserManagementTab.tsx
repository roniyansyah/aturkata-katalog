"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Search,
  Shield,
  Trash2,
  User as UserIcon,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type {
  AdminUserView,
  PasswordResetRequest,
  ResetRequestStatus,
  UserRole,
} from "@/types/catalog";
import { formatDateId } from "@/lib/format";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { LoadingSpinner } from "@/components/ui/LoadingState";
import {
  AdminPagination,
  AdminSortToolbar,
  SortableHeader,
  compareValues,
  useTablePagination,
  type SortDirection,
  type SortOption,
} from "./AdminTableControls";

type UserSortKey =
  | "created_at"
  | "full_name"
  | "whatsapp"
  | "role"
  | "orders_count";

const USER_SORT_OPTIONS: readonly SortOption<UserSortKey>[] = [
  { key: "created_at", label: "Tanggal Daftar" },
  { key: "full_name", label: "Nama Pengguna" },
  { key: "whatsapp", label: "Nomor WhatsApp" },
  { key: "role", label: "Role & Metode" },
  { key: "orders_count", label: "Jumlah Order" },
];

type ResetSortKey = "requested_at" | "user_name" | "status";

const RESET_SORT_OPTIONS: readonly SortOption<ResetSortKey>[] = [
  { key: "requested_at", label: "Tanggal Diajukan" },
  { key: "user_name", label: "Nama Pengguna" },
  { key: "status", label: "Status Permintaan" },
];

interface UserManagementTabProps {
  users: AdminUserView[];
  resetRequests: PasswordResetRequest[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

const RESET_STATUS_BADGE: Record<
  ResetRequestStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Menunggu",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  resolved: {
    label: "Selesai",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  dismissed: {
    label: "Diabaikan",
    className: "border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]",
  },
};

export function UserManagementTab({
  users,
  resetRequests,
  currentUserId,
  onRefresh,
}: UserManagementTabProps) {
  const [subTab, setSubTab] = useState<"users" | "resets">("users");

  // Users filter & search
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [providerFilter, setProviderFilter] = useState<
    "all" | "email" | "google"
  >("all");
  const [userSortKey, setUserSortKey] = useState<UserSortKey>("created_at");
  const [userSortDir, setUserSortDir] = useState<SortDirection>("desc");

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newWhatsapp, setNewWhatsapp] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("user");
  const [newPassword, setNewPassword] = useState("");

  // Edit / Direct Password Reset modal
  const [editingUser, setEditingUser] = useState<AdminUserView | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editWhatsapp, setEditWhatsapp] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("user");
  const [editNewPassword, setEditNewPassword] = useState("");
  const [confirmUpdate, setConfirmUpdate] = useState(false);

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Reset requests filter & search
  const [resetSearch, setResetSearch] = useState("");
  const [resetStatusFilter, setResetStatusFilter] = useState<
    "all" | ResetRequestStatus
  >("all");
  const [resetSortKey, setResetSortKey] = useState<ResetSortKey>("requested_at");
  const [resetSortDir, setResetSortDir] = useState<SortDirection>("desc");
  const [resetDrafts, setResetDrafts] = useState<Record<string, string>>({});

  // Shared busy & feedback
  const [busy, setBusy] = useState(false);
  const [busyResetId, setBusyResetId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useOverlayDismiss(createOpen || Boolean(editingUser), () => {
    setCreateOpen(false);
    setEditingUser(null);
    setConfirmUpdate(false);
  });

  const pendingResetCount = useMemo(
    () => resetRequests.filter((r) => r.status === "pending").length,
    [resetRequests]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const matched = users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (providerFilter !== "all" && u.auth_provider !== providerFilter)
        return false;
      if (q) {
        const hay = `${u.full_name} ${u.email} ${u.whatsapp}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      switch (userSortKey) {
        case "created_at":
          return compareValues(
            new Date(a.created_at).getTime(),
            new Date(b.created_at).getTime(),
            userSortDir
          );
        case "full_name":
          return compareValues(a.full_name, b.full_name, userSortDir);
        case "whatsapp":
          return compareValues(a.whatsapp, b.whatsapp, userSortDir);
        case "role":
          return compareValues(a.role, b.role, userSortDir);
        case "orders_count":
          return compareValues(a.orders_count, b.orders_count, userSortDir);
      }
    });
  }, [users, userSearch, roleFilter, providerFilter, userSortKey, userSortDir]);

  const userPagination = useTablePagination(
    filteredUsers,
    `${userSearch}|${roleFilter}|${providerFilter}|${userSortKey}|${userSortDir}`
  );

  function handleUserSort(key: UserSortKey) {
    if (userSortKey === key) {
      setUserSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setUserSortKey(key);
      setUserSortDir(
        key === "created_at" || key === "orders_count" ? "desc" : "asc"
      );
    }
  }

  const filteredResets = useMemo(() => {
    const q = resetSearch.trim().toLowerCase();
    const matched = resetRequests.filter((req) => {
      if (resetStatusFilter !== "all" && req.status !== resetStatusFilter)
        return false;
      if (q) {
        const hay = `${req.user_name} ${req.user_email} ${req.user_whatsapp} ${
          req.note || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      switch (resetSortKey) {
        case "requested_at":
          return compareValues(
            new Date(a.requested_at).getTime(),
            new Date(b.requested_at).getTime(),
            resetSortDir
          );
        case "user_name":
          return compareValues(a.user_name, b.user_name, resetSortDir);
        case "status":
          return compareValues(a.status, b.status, resetSortDir);
      }
    });
  }, [resetRequests, resetSearch, resetStatusFilter, resetSortKey, resetSortDir]);

  const resetPagination = useTablePagination(
    filteredResets,
    `${resetSearch}|${resetStatusFilter}|${resetSortKey}|${resetSortDir}`
  );

  function openEditModal(u: AdminUserView) {
    setEditingUser(u);
    setEditName(u.full_name);
    setEditEmail(u.email);
    setEditWhatsapp(u.whatsapp);
    setEditRole(u.role);
    setEditNewPassword("");
    setConfirmUpdate(false);
    setFeedback(null);
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newName,
          email: newEmail,
          whatsapp: newWhatsapp,
          role: newRole,
          password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Gagal menambahkan pengguna.",
        });
        return;
      }

      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewWhatsapp("");
      setNewRole("user");
      setNewPassword("");
      await onRefresh();
      setFeedback({
        type: "ok",
        text: "Akun pengguna baru berhasil ditambahkan.",
      });
    } catch {
      setFeedback({
        type: "err",
        text: "Terjadi kesalahan koneksi saat menambahkan pengguna.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function executeUpdateUser() {
    if (!editingUser) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingUser.id,
          fullName: editName,
          email: editEmail,
          whatsapp: editWhatsapp,
          role: editRole,
          newPassword: editNewPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConfirmUpdate(false);
        setFeedback({
          type: "err",
          text: data.error || "Gagal memperbarui data pengguna.",
        });
        return;
      }

      setConfirmUpdate(false);
      setEditingUser(null);
      await onRefresh();
      setFeedback({
        type: "ok",
        text: editNewPassword.trim()
          ? "Data pengguna & password baru berhasil disimpan."
          : "Data pengguna berhasil diperbarui.",
      });
    } catch {
      setConfirmUpdate(false);
      setFeedback({
        type: "err",
        text: "Terjadi kesalahan koneksi saat menyimpan perubahan.",
      });
    } finally {
      setBusy(false);
    }
  }

  function handleUpdateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    if (!confirmUpdate) {
      setConfirmUpdate(true);
      return;
    }
    void executeUpdateUser();
  }

  async function handleDeleteUser(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Gagal menghapus pengguna.",
        });
        return;
      }
      setConfirmDeleteId(null);
      await onRefresh();
      setFeedback({
        type: "ok",
        text: "Akun pengguna berhasil dihapus.",
      });
    } catch {
      setFeedback({
        type: "err",
        text: "Terjadi kesalahan koneksi saat menghapus pengguna.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateResetStatus(
    id: string,
    status: ResetRequestStatus,
    withPassword = false
  ) {
    const pwd = withPassword ? (resetDrafts[id] || "").trim() : undefined;
    if (withPassword && pwd && pwd.length < 6) {
      setFeedback({
        type: "err",
        text: "Password baru minimal 6 karakter jika diisi.",
      });
      return;
    }

    setBusyResetId(id);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status,
          newPassword: pwd || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Gagal memperbarui permintaan reset password.",
        });
        return;
      }

      setResetDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await onRefresh();
      setFeedback({
        type: "ok",
        text:
          status === "resolved"
            ? pwd
              ? "Password pengguna berhasil diperbarui dan permintaan ditandai selesai."
              : "Permintaan reset password ditandai selesai."
            : "Permintaan reset password ditandai diabaikan.",
      });
    } catch {
      setFeedback({
        type: "err",
        text: "Terjadi kesalahan koneksi saat memperbarui permintaan.",
      });
    } finally {
      setBusyResetId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Sub-tab Navigation */}
      <div className="rounded-lg border border-[#e4e2dc] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#18181b]">
              User Management & Reset Password
            </h2>
            <p className="text-xs text-[#52525b]">
              Kelola akun pengguna, atur peran (user/admin), ubah password
              langsung, serta pantau pengajuan reset password.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Pengguna</span>
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 border-t border-[#f3f2ee] pt-3">
          <button
            type="button"
            onClick={() => setSubTab("users")}
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === "users"
                ? "border-[#14532d] bg-[#14532d] text-white"
                : "border-[#d4d2cb] bg-[#fafaf8] text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Daftar Pengguna</span>
            <span className="font-mono text-[11px] tabular-nums">
              ({users.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("resets")}
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === "resets"
                ? "border-[#14532d] bg-[#14532d] text-white"
                : "border-[#d4d2cb] bg-[#fafaf8] text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Permintaan Reset Password</span>
            {pendingResetCount > 0 && (
              <span
                className={`font-mono text-[11px] font-bold tabular-nums ${
                  subTab === "resets" ? "text-amber-200" : "text-amber-700"
                }`}
              >
                ({pendingResetCount} menunggu)
              </span>
            )}
          </button>
        </div>

        {feedback && (
          <p
            className={`rounded-md border px-3 py-2 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {/* Sub-tab 1: Registered Users List */}
      {subTab === "users" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#e4e2dc] bg-white p-4 grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama, email, atau nomor WhatsApp..."
                className="w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] pl-9 pr-3 py-2 text-xs text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as "all" | UserRole)
              }
              aria-label="Filter role pengguna"
              className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs text-[#18181b] focus:border-[#14532d] focus:bg-white focus:outline-none"
            >
              <option value="all">Semua Role</option>
              <option value="user">User / Pembeli</option>
              <option value="admin">Admin</option>
            </select>

            <select
              value={providerFilter}
              onChange={(e) =>
                setProviderFilter(
                  e.target.value as "all" | "email" | "google"
                )
              }
              aria-label="Filter metode login"
              className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs text-[#18181b] focus:border-[#14532d] focus:bg-white focus:outline-none"
            >
              <option value="all">Semua Metode Login</option>
              <option value="email">Email & Password</option>
              <option value="google">Google Auth</option>
            </select>
          </div>

          <AdminSortToolbar
            options={USER_SORT_OPTIONS}
            sortKey={userSortKey}
            direction={userSortDir}
            onSortKeyChange={(key) => {
              setUserSortKey(key);
              setUserSortDir(
                key === "created_at" || key === "orders_count" ? "desc" : "asc"
              );
            }}
            onToggleDirection={() =>
              setUserSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            totalItems={userPagination.totalItems}
            pageSize={userPagination.pageSize}
            onPageSizeChange={userPagination.setPageSize}
            labelPrefix="pengguna"
          />

          {userPagination.pagedItems.length === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white px-6 py-12 text-center space-y-2">
              <Users className="mx-auto h-7 w-7 text-[#a1a1aa]" />
              <p className="text-sm font-semibold text-[#18181b]">
                Tidak ada pengguna yang cocok
              </p>
              <p className="text-xs text-[#52525b]">
                Ubah kata kunci pencarian atau filter role di atas.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="space-y-3 md:hidden">
                {userPagination.pagedItems.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const pendingReq = resetRequests.find(
                    (r) =>
                      r.status === "pending" &&
                      r.user_email.toLowerCase() === u.email.toLowerCase()
                  );
                  return (
                    <article
                      key={u.id}
                      className="rounded-lg border border-[#e4e2dc] bg-white p-4 space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#18181b]">
                            <span className="truncate">{u.full_name}</span>
                            {isSelf && (
                              <span className="rounded border border-[#d4d2cb] bg-[#f3f2ee] px-1.5 py-0.5 text-[10px] font-medium text-[#52525b]">
                                Anda
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[#52525b]">
                            {u.email}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            u.role === "admin"
                              ? "border-[#14532d]/30 bg-[#14532d]/10 text-[#14532d]"
                              : "border-[#e4e2dc] bg-[#f3f2ee] text-[#3f3f46]"
                          }`}
                        >
                          {u.role === "admin" ? (
                            <Shield className="h-3 w-3" />
                          ) : (
                            <UserIcon className="h-3 w-3" />
                          )}
                          <span>{u.role === "admin" ? "Admin" : "User"}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-md border border-[#f3f2ee] bg-[#fafaf8] p-2.5 text-[11px] text-[#52525b]">
                        <div>
                          <span className="block text-[10px]">WhatsApp</span>
                          <span className="font-mono text-[#18181b]">
                            {u.whatsapp || "-"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px]">
                            Metode / Order
                          </span>
                          <span className="text-[#18181b]">
                            {u.auth_provider === "google" ? "Google" : "Email"}{" "}
                            · {u.orders_count} order
                          </span>
                        </div>
                      </div>

                      {pendingReq && (
                        <p className="text-[11px] font-medium text-amber-700">
                          Mengajukan reset password
                        </p>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Kelola / Reset</span>
                        </button>

                        {confirmDeleteId === u.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteUser(u.id)}
                              className="rounded-md bg-red-600 px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                            >
                              Konfirmasi
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-[#d4d2cb] bg-white px-2.5 py-2 text-[11px] text-[#52525b] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setConfirmDeleteId(u.id)}
                            aria-label="Hapus pengguna"
                            className="inline-flex items-center justify-center rounded-md border border-[#d4d2cb] bg-white p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#e4e2dc] bg-[#fafaf8] text-[11px] font-semibold text-[#52525b]">
                    <tr>
                      <SortableHeader
                        label="Pengguna"
                        sortKey="full_name"
                        activeKey={userSortKey}
                        direction={userSortDir}
                        onSort={handleUserSort}
                      />
                      <SortableHeader
                        label="WhatsApp"
                        sortKey="whatsapp"
                        activeKey={userSortKey}
                        direction={userSortDir}
                        onSort={handleUserSort}
                      />
                      <SortableHeader
                        label="Role & Metode"
                        sortKey="role"
                        activeKey={userSortKey}
                        direction={userSortDir}
                        onSort={handleUserSort}
                      />
                      <SortableHeader
                        label="Order"
                        sortKey="orders_count"
                        activeKey={userSortKey}
                        direction={userSortDir}
                        onSort={handleUserSort}
                      />
                      <SortableHeader
                        label="Terdaftar"
                        sortKey="created_at"
                        activeKey={userSortKey}
                        direction={userSortDir}
                        onSort={handleUserSort}
                      />
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f2ee]">
                    {userPagination.pagedItems.map((u) => {
                      const isSelf = u.id === currentUserId;
                      const pendingReq = resetRequests.find(
                        (r) =>
                          r.status === "pending" &&
                          r.user_email.toLowerCase() === u.email.toLowerCase()
                      );

                      return (
                        <tr key={u.id} className="hover:bg-[#fafaf8]">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#18181b] flex items-center gap-1.5">
                              <span>{u.full_name}</span>
                              {isSelf && (
                                <span className="rounded border border-[#d4d2cb] bg-[#f3f2ee] px-1.5 py-0.5 text-[10px] font-medium text-[#52525b]">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-[#52525b]">
                              {u.email}
                            </div>
                            {pendingReq && (
                              <p className="mt-1 text-[11px] font-medium text-amber-700">
                                Mengajukan reset password
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#18181b]">
                            {u.whatsapp || "-"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                  u.role === "admin"
                                    ? "border-[#14532d]/30 bg-[#14532d]/10 text-[#14532d]"
                                    : "border-[#e4e2dc] bg-[#f3f2ee] text-[#3f3f46]"
                                }`}
                              >
                                {u.role === "admin" ? (
                                  <Shield className="h-3 w-3" />
                                ) : (
                                  <UserIcon className="h-3 w-3" />
                                )}
                                <span>
                                  {u.role === "admin" ? "Admin" : "User"}
                                </span>
                              </span>
                              <span className="rounded-md border border-[#e4e2dc] bg-white px-2 py-0.5 text-[11px] text-[#52525b]">
                                {u.auth_provider === "google"
                                  ? "Google"
                                  : "Email"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[#18181b]">
                            {u.orders_count}
                          </td>
                          <td className="px-4 py-3 text-[#52525b] whitespace-nowrap">
                            {formatDateId(u.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Kelola / Reset</span>
                              </button>

                              {confirmDeleteId === u.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeleteUser(u.id)}
                                    className="rounded-md bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    Konfirmasi
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-md border border-[#d4d2cb] bg-white px-2 py-1.5 text-[11px] text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  title={
                                    isSelf
                                      ? "Akun yang sedang aktif tidak bisa dihapus"
                                      : "Hapus pengguna"
                                  }
                                  onClick={() => setConfirmDeleteId(u.id)}
                                  className="inline-flex items-center rounded-md border border-[#d4d2cb] bg-white p-1.5 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                currentPage={userPagination.currentPage}
                totalPages={userPagination.totalPages}
                totalItems={userPagination.totalItems}
                startIndex={userPagination.startIndex}
                endIndex={userPagination.endIndex}
                pageSize={userPagination.pageSize}
                onPageChange={userPagination.setPage}
                onPageSizeChange={userPagination.setPageSize}
                itemLabel="pengguna"
              />
            </>
          )}
        </div>
      )}

      {/* Sub-tab 2: Password Reset Requests */}
      {subTab === "resets" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#e4e2dc] bg-white p-4 grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]" />
              <input
                type="text"
                value={resetSearch}
                onChange={(e) => setResetSearch(e.target.value)}
                placeholder="Cari nama, email, nomor WhatsApp, atau catatan..."
                className="w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] pl-9 pr-3 py-2 text-xs text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={resetStatusFilter}
              onChange={(e) =>
                setResetStatusFilter(
                  e.target.value as "all" | ResetRequestStatus
                )
              }
              aria-label="Filter status reset password"
              className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs text-[#18181b] focus:border-[#14532d] focus:bg-white focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu</option>
              <option value="resolved">Selesai</option>
              <option value="dismissed">Diabaikan</option>
            </select>
          </div>

          <AdminSortToolbar
            options={RESET_SORT_OPTIONS}
            sortKey={resetSortKey}
            direction={resetSortDir}
            onSortKeyChange={(key) => {
              setResetSortKey(key);
              setResetSortDir(key === "requested_at" ? "desc" : "asc");
            }}
            onToggleDirection={() =>
              setResetSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            totalItems={resetPagination.totalItems}
            pageSize={resetPagination.pageSize}
            onPageSizeChange={resetPagination.setPageSize}
            labelPrefix="permintaan"
          />

          {resetPagination.pagedItems.length === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white px-6 py-12 text-center space-y-2">
              <KeyRound className="mx-auto h-7 w-7 text-[#a1a1aa]" />
              <p className="text-sm font-semibold text-[#18181b]">
                Belum ada permintaan reset password
              </p>
              <p className="text-xs text-[#52525b]">
                Permintaan yang dikirim pengguna melalui tombol &ldquo;Ajukan
                Reset Password&rdquo; di menu Profil akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {resetPagination.pagedItems.map((req) => {
                const badge = RESET_STATUS_BADGE[req.status];
                const isBusy = busyResetId === req.id;

                return (
                  <article
                    key={req.id}
                    className="rounded-lg border border-[#e4e2dc] bg-white p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm font-bold text-[#18181b]">
                            {req.user_name}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52525b]">
                          <span>
                            Email:{" "}
                            <span className="font-mono text-[#18181b]">
                              {req.user_email}
                            </span>
                          </span>
                          <span>
                            WhatsApp:{" "}
                            <span className="font-mono text-[#18181b]">
                              {req.user_whatsapp || "-"}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="text-right text-[11px] text-[#52525b] space-y-0.5">
                        <p>Diajukan: {formatDateId(req.requested_at)}</p>
                        {req.resolved_at && (
                          <p>
                            Ditindaklanjuti: {formatDateId(req.resolved_at)}
                          </p>
                        )}
                      </div>
                    </div>

                    {req.note && (
                      <div className="rounded-md border border-[#e4e2dc] bg-[#fafaf8] px-3 py-2 text-xs text-[#3f3f46]">
                        <span className="font-semibold text-[#18181b]">
                          Catatan:
                        </span>{" "}
                        {req.note}
                      </div>
                    )}

                    {req.status === "pending" && (
                      <div className="flex flex-col gap-2.5 border-t border-[#f3f2ee] pt-3 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={resetDrafts[req.id] || ""}
                          onChange={(e) =>
                            setResetDrafts((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="Opsional: isi password baru (min. 6 karakter)"
                          className="flex-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleUpdateResetStatus(req.id, "resolved", true)
                            }
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <LoadingSpinner className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isBusy ? "Menyimpan..." : "Reset & Selesaikan"}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleUpdateResetStatus(
                                req.id,
                                "dismissed",
                                false
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs font-semibold text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Abaikan</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}

              <AdminPagination
                currentPage={resetPagination.currentPage}
                totalPages={resetPagination.totalPages}
                totalItems={resetPagination.totalItems}
                startIndex={resetPagination.startIndex}
                endIndex={resetPagination.endIndex}
                pageSize={resetPagination.pageSize}
                onPageChange={resetPagination.setPage}
                onPageSizeChange={resetPagination.setPageSize}
                itemLabel="permintaan"
              />
            </div>
          )}
        </div>
      )}

      {/* Modal: Tambah Pengguna */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-[#e4e2dc] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e4e2dc] px-5 py-4">
              <h3 className="font-display text-base font-bold text-[#18181b]">
                Tambah Pengguna Baru
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-1 text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[#18181b]">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={newWhatsapp}
                    onChange={(e) => setNewWhatsapp(e.target.value)}
                    placeholder="0812..."
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono focus:border-[#14532d] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Role Akun *
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                  >
                    <option value="user">User / Pembeli</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Password Awal * (min. 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2 font-semibold text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 font-semibold text-white hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                >
                  {busy && <LoadingSpinner className="h-3.5 w-3.5" />}
                  <span>{busy ? "Menyimpan..." : "Buat Akun"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Kelola Pengguna & Reset Password Langsung */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingUser(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-[#e4e2dc] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e4e2dc] px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#18181b]">
                  Kelola Akun Pengguna
                </h3>
                <p className="font-mono text-[11px] text-[#52525b]">
                  {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-md p-1 text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[#18181b]">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono focus:border-[#14532d] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Role Akun
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    disabled={editingUser.id === currentUserId}
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 disabled:opacity-60 focus:border-[#14532d] focus:bg-white focus:outline-none"
                  >
                    <option value="user">User / Pembeli</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-[#f3f2ee] pt-3">
                <label className="block font-medium text-[#18181b]">
                  Reset Password Langsung (Opsional)
                </label>
                <input
                  type="text"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ingin mengubah password"
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 focus:border-[#14532d] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#52525b]">
                  Jika diisi (minimal 6 karakter), password baru langsung aktif
                  dan permintaan reset password yang tertunda untuk akun ini
                  otomatis ditandai selesai.
                </p>
              </div>

              {confirmUpdate && (
                <div
                  role="alert"
                  className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2.5 text-amber-950"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div className="text-[11px] leading-relaxed">
                      <p className="font-semibold">
                        Konfirmasi Perubahan Akun Pengguna
                      </p>
                      <p className="mt-0.5 text-amber-900">
                        Perubahan profil atau role untuk{" "}
                        <strong className="font-mono">{editingUser.email}</strong>{" "}
                        akan langsung diterapkan di Supabase.
                      </p>
                      {editNewPassword.trim() && (
                        <p className="mt-1 font-semibold text-red-800">
                          Perhatian: Password akun ini akan langsung diganti
                          dengan password baru yang Anda isi.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmUpdate(false)}
                      className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={executeUpdateUser}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? (
                        <LoadingSpinner className="h-3 w-3" />
                      ) : (
                        <Save className="h-3 w-3" />
                      )}
                      <span>
                        {busy ? "Menyimpan..." : "Ya, Simpan Perubahan"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {!confirmUpdate && (
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditingUser(null)}
                    className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2 font-semibold text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 font-semibold text-white hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? (
                      <LoadingSpinner className="h-3.5 w-3.5" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>{busy ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
