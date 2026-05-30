'use client'

import { useCallback, useEffect, useState } from 'react'
import { Search, ShieldAlert, ShieldCheck, MoreHorizontal } from 'lucide-react'
import {
  listAdminUsers,
  banUser,
  unbanUser,
  updateUserRole,
  type AdminUser,
  type AdminUserListParams,
} from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { isSuperuser } from '@/lib/auth'
import { Avatar } from '@/components/common/Avatar'

type Filter = AdminUserListParams

export default function AdminUsersPage() {
  const { user: me } = useAuth()
  const canEditRole = isSuperuser(me)

  const [filter, setFilter] = useState<Filter>({ limit: 30 })
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionId, setActionId] = useState<number | null>(null)
  const [modal, setModal] = useState<
    | { type: 'ban'; user: AdminUser }
    | { type: 'role'; user: AdminUser }
    | null
  >(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listAdminUsers(filter)
      setUsers(data)
    } catch {
      setError('Không tải được danh sách người dùng.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  function updateUser(updated: AdminUser) {
    setUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)))
  }

  async function handleUnban(u: AdminUser) {
    setActionId(u.id)
    try {
      const updated = await unbanUser(u.id)
      updateUser(updated)
    } catch {
      setError('Không thể bỏ khoá người dùng này.')
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      <header className="mb-5">
        <h1 className="text-[1.5rem] font-bold">Người dùng</h1>
        <p className="text-text-secondary text-sm mt-1">
          Quản lý tài khoản, khoá/mở khoá, đổi role.
        </p>
      </header>

      <Toolbar filter={filter} onChange={setFilter} />

      {error && (
        <div className="my-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}

      <div className="mt-4 border border-border rounded-xl overflow-hidden">
        <div className="grid grid-cols-[1fr_120px_140px_160px] gap-3 px-4 py-2.5 border-b border-border bg-surface text-text-secondary text-xs uppercase font-bold tracking-wide">
          <div>Người dùng</div>
          <div>Role</div>
          <div>Trạng thái</div>
          <div className="text-right">Hành động</div>
        </div>

        {loading && users.length === 0 ? (
          <EmptyRow text="Đang tải…" />
        ) : users.length === 0 ? (
          <EmptyRow text="Không có người dùng nào." />
        ) : (
          users.map(u => (
            <UserRow
              key={u.id}
              user={u}
              isSelf={me?.id === u.id}
              canEditRole={canEditRole}
              working={actionId === u.id}
              onBan={() => setModal({ type: 'ban', user: u })}
              onUnban={() => handleUnban(u)}
              onEditRole={() => setModal({ type: 'role', user: u })}
            />
          ))
        )}
      </div>

      {modal?.type === 'ban' && (
        <BanModal
          user={modal.user}
          onClose={() => setModal(null)}
          onDone={updated => {
            updateUser(updated)
            setModal(null)
          }}
        />
      )}

      {modal?.type === 'role' && (
        <RoleModal
          user={modal.user}
          onClose={() => setModal(null)}
          onDone={updated => {
            updateUser(updated)
            setModal(null)
          }}
        />
      )}
    </div>
  )
}

function Toolbar({
  filter,
  onChange,
}: {
  filter: Filter
  onChange: (f: Filter) => void
}) {
  const [q, setQ] = useState(filter.q ?? '')

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        onSubmit={e => {
          e.preventDefault()
          onChange({ ...filter, q: q.trim() || undefined })
        }}
        className="flex-1 min-w-[220px] relative"
      >
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
        />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Tìm theo username hoặc email…"
          className="w-full bg-surface border border-border rounded-full pl-9 pr-4 py-2 text-sm outline-none focus:border-twitter-500 transition-colors"
        />
      </form>

      <Select
        value={filter.role ?? ''}
        onChange={v => onChange({ ...filter, role: (v || undefined) as Filter['role'] })}
        options={[
          { value: '', label: 'Tất cả role' },
          { value: 'user', label: 'User' },
          { value: 'admin', label: 'Admin' },
          { value: 'superuser', label: 'Superuser' },
        ]}
      />

      <Select
        value={filter.status ?? ''}
        onChange={v => onChange({ ...filter, status: (v || undefined) as Filter['status'] })}
        options={[
          { value: '', label: 'Tất cả trạng thái' },
          { value: 'active', label: 'Đang hoạt động' },
          { value: 'banned', label: 'Bị khoá' },
        ]}
      />
    </div>
  )
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="bg-surface border border-border rounded-full px-3 py-2 text-sm outline-none focus:border-twitter-500 cursor-pointer"
    >
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function UserRow({
  user,
  isSelf,
  canEditRole,
  working,
  onBan,
  onUnban,
  onEditRole,
}: {
  user: AdminUser
  isSelf: boolean
  canEditRole: boolean
  working: boolean
  onBan: () => void
  onUnban: () => void
  onEditRole: () => void
}) {
  const banned = !!user.banned_at
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menuOpen])

  return (
    <div className="grid grid-cols-[1fr_120px_140px_160px] items-center gap-3 px-4 py-3 border-b border-border last:border-b-0 hover:bg-surface/50 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar username={user.username} avatarUrl={user.avatar_url} size={36} />
        <div className="min-w-0">
          <div className="font-semibold text-sm truncate">
            @{user.username}
            {isSelf && (
              <span className="ml-1.5 text-[10px] uppercase font-bold tracking-wide text-text-secondary">
                (bạn)
              </span>
            )}
          </div>
          <div className="text-text-secondary text-xs truncate">{user.email}</div>
        </div>
      </div>

      <div>
        <RoleBadge role={user.role} />
      </div>

      <div>
        {banned ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-xs font-semibold">
            <ShieldAlert size={12} /> Đã khoá
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 text-xs font-semibold">
            <ShieldCheck size={12} /> Hoạt động
          </span>
        )}
      </div>

      <div className="flex justify-end relative" onClick={e => e.stopPropagation()}>
        <button
          onClick={() => setMenuOpen(v => !v)}
          disabled={working}
          className="p-2 rounded-full hover:bg-surface text-text-secondary cursor-pointer disabled:opacity-50"
          aria-label="Thao tác"
        >
          <MoreHorizontal size={18} />
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-[calc(100%+4px)] w-44 bg-background border border-border rounded-xl shadow-lg overflow-hidden z-20">
            {banned ? (
              <MenuItem
                label="Bỏ khoá"
                onClick={() => {
                  setMenuOpen(false)
                  onUnban()
                }}
              />
            ) : (
              <MenuItem
                label="Khoá tài khoản"
                danger
                disabled={isSelf || user.role === 'superuser'}
                onClick={() => {
                  setMenuOpen(false)
                  onBan()
                }}
              />
            )}
            <MenuItem
              label="Đổi role"
              disabled={!canEditRole}
              onClick={() => {
                setMenuOpen(false)
                onEditRole()
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function MenuItem({
  label,
  onClick,
  danger,
  disabled,
}: {
  label: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
        danger ? 'text-red-500 hover:bg-red-500/10' : 'text-text-primary hover:bg-surface'
      }`}
    >
      {label}
    </button>
  )
}

function RoleBadge({ role }: { role: AdminUser['role'] }) {
  const styles =
    role === 'superuser'
      ? 'bg-purple-500/15 text-purple-400'
      : role === 'admin'
      ? 'bg-twitter-500/15 text-twitter-500'
      : 'bg-surface text-text-secondary'

  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${styles}`}
    >
      {role}
    </span>
  )
}

function EmptyRow({ text }: { text: string }) {
  return <div className="px-4 py-8 text-center text-text-secondary text-sm">{text}</div>
}

function BanModal({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser
  onClose: () => void
  onDone: (u: AdminUser) => void
}) {
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setLoading(true)
    setError(null)
    try {
      const updated = await banUser(user.id, reason.trim() || undefined)
      onDone(updated)
    } catch (err: unknown) {
      const e = err as { detail?: string }
      setError(e.detail ?? 'Không thể khoá tài khoản này.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal onClose={onClose} title={`Khoá @${user.username}?`}>
      <p className="text-text-secondary text-sm mb-4">
        Người dùng này sẽ không thể đăng nhập hoặc dùng API cho đến khi bạn bỏ khoá.
      </p>
      <label className="block text-text-secondary text-xs font-medium mb-1">
        Lý do (tuỳ chọn)
      </label>
      <input
        value={reason}
        onChange={e => setReason(e.target.value)}
        placeholder="VD: spam, vi phạm cộng đồng…"
        maxLength={255}
        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-twitter-500 transition-colors"
      />
      {error && <p className="mt-2 text-red-500 text-sm">{error}</p>}
      <ModalActions>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-border text-sm font-bold hover:bg-surface transition-colors cursor-pointer"
        >
          Huỷ
        </button>
        <button
          onClick={submit}
          disabled={loading}
          className="px-4 py-2 rounded-full bg-red-500 hover:bg-red-600 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Đang khoá…' : 'Khoá tài khoản'}
        </button>
      </ModalActions>
    </Modal>
  )
}

function RoleModal({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser
  onClose: () => void
  onDone: (u: AdminUser) => void
}) {
  const [role, setRole] = useState<AdminUser['role']>(user.role)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setLoading(true)
    setError(null)
    try {
      const updated = await updateUserRole(user.id, role)
      onDone(updated)
    } catch (err: unknown) {
      const e = err as { detail?: string }
      setError(e.detail ?? 'Không thể đổi role.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal onClose={onClose} title={`Đổi role cho @${user.username}`}>
      <p className="text-text-secondary text-sm mb-4">
        Chỉ superuser mới có thể đổi role. Cẩn thận khi promote — admin có quyền xoá nội dung và khoá user.
      </p>
      <div className="flex flex-col gap-2">
        {(['user', 'admin', 'superuser'] as const).map(r => (
          <label
            key={r}
            className={`flex items-center gap-3 px-3 py-2.5 border rounded-lg cursor-pointer transition-colors ${
              role === r ? 'border-twitter-500 bg-twitter-500/5' : 'border-border hover:bg-surface'
            }`}
          >
            <input
              type="radio"
              name="role"
              value={r}
              checked={role === r}
              onChange={() => setRole(r)}
              className="accent-twitter-500 cursor-pointer"
            />
            <RoleBadge role={r} />
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-red-500 text-sm">{error}</p>}
      <ModalActions>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-border text-sm font-bold hover:bg-surface transition-colors cursor-pointer"
        >
          Huỷ
        </button>
        <button
          onClick={submit}
          disabled={loading || role === user.role}
          className="px-4 py-2 rounded-full bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer"
        >
          {loading ? 'Đang lưu…' : 'Lưu'}
        </button>
      </ModalActions>
    </Modal>
  )
}

function Modal({
  onClose,
  title,
  children,
}: {
  onClose: () => void
  title: string
  children: React.ReactNode
}) {
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="bg-background border border-border rounded-2xl w-full max-w-md p-5"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-[1.05rem] font-bold mb-2">{title}</h3>
        {children}
      </div>
    </div>
  )
}

function ModalActions({ children }: { children: React.ReactNode }) {
  return <div className="flex justify-end gap-2 mt-5">{children}</div>
}
