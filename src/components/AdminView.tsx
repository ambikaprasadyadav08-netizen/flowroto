import { Lock, Shield } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, formatCompactNumber, formatShortDate, setAuthToken } from '../lib/api';
import { AuthUser, ComplaintItem, MediaItem } from '../types';

interface AdminViewProps {
  user: AuthUser | null;
  onUserUpdated: (user: AuthUser) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    activeCreators: number;
    totalMedia: number;
    pendingMedia: number;
    totalDownloads: number;
    totalViews: number;
    openComplaints: number;
  };
  settings: {
    moderationRequired: boolean;
  };
}

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: 'creator' | 'admin';
  status: 'active' | 'suspended';
  uploadsCount: number;
}

export function AdminView({ user, onUserUpdated, onOpenAuth, onToast }: AdminViewProps) {
  const [adminStatus, setAdminStatus] = useState<{
    envConfigured: boolean;
    claimed: boolean;
    needsSetup: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [tab, setTab] = useState<'overview' | 'users' | 'media' | 'complaints'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);

  useEffect(() => {
    void apiRequest<{ envConfigured: boolean; claimed: boolean; needsSetup: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const loadAllAdmin = async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [ov, uRes, mRes, cRes] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<{ users: AdminUserRow[] }>('/api/admin/users'),
        apiRequest<{ items: MediaItem[] }>('/api/admin/media'),
        apiRequest<{ complaints: ComplaintItem[] }>('/api/admin/complaints'),
      ]);
      setOverview(ov);
      setUsers(uRes.users);
      setMedia(mRes.items);
      setComplaints(cRes.complaints);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load admin console.', 'error');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAllAdmin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, user?.id]);

  const handleAdminSetupOrUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setUnlocking(true);
    try {
      const endpoint = adminStatus?.needsSetup ? '/api/auth/claim-admin' : '/api/auth/admin-unlock';
      const res = await apiRequest<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      setAuthToken(res.token);
      onUserUpdated(res.user);
      setPasscode('');
      onToast(
        adminStatus?.needsSetup ? 'Admin passcode saved and access granted.' : 'Admin console unlocked.',
        'success'
      );
      setAdminStatus((prev) => (prev ? { ...prev, needsSetup: false, claimed: true } : prev));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Admin verification failed.', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  const handleUserStatus = async (id: string, status: 'active' | 'suspended') => {
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`User updated to ${status}.`, 'success');
      void loadAllAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleMediaStatus = async (id: string, status: 'approved' | 'pending' | 'removed') => {
    try {
      await apiRequest(`/api/admin/media/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Media marked ${status}.`, 'success');
      void loadAllAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleComplaintStatus = async (id: string, status: 'upheld' | 'dismissed') => {
    try {
      await apiRequest(`/api/admin/complaints/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(
        status === 'upheld' ? 'Complaint upheld and media removed.' : 'Complaint dismissed.',
        'success'
      );
      void loadAllAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleToggleModeration = async () => {
    if (!overview) return;
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ moderationRequired: !overview.settings.moderationRequired }),
      });
      onToast('Moderation setting updated.', 'success');
      void loadAllAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update setting.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-neutral-600 dark:text-neutral-300" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
          Administrator sign-in required
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Please sign in with your MediaShare account first to access or configure the Admin Console.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 rounded-lg bg-[#D9381E] text-white text-sm font-medium cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  if (user.role !== 'admin') {
    const isSetup = Boolean(adminStatus?.needsSetup);
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <form
          onSubmit={handleAdminSetupOrUnlock}
          className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
              <Shield className="w-5 h-5 text-[#D9381E] dark:text-[#F05237]" />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
                {isSetup ? 'Claim Admin Access' : 'Unlock Admin Panel'}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {isSetup ? 'One-time first-run setup' : 'Authorized administrators only'}
              </p>
            </div>
          </div>

          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {isSetup
              ? 'No ADMIN_PASSCODE environment variable is set yet. Choose a strong passcode (8+ characters) to lock this Admin Console and assign your account as administrator. It is hashed with scrypt and stored securely on the server.'
              : 'Enter the server administrator passcode to unlock user, media, and copyright moderation controls.'}
          </p>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              {isSetup ? 'Create admin passcode' : 'Admin passcode'}
            </label>
            <input
              type="password"
              required
              minLength={isSetup ? 8 : 1}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={isSetup ? 'Minimum 8 characters' : 'Enter admin passcode'}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={unlocking}
            className="w-full py-2.5 rounded-lg bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {unlocking ? 'Verifying…' : isSetup ? 'Set passcode & open Admin Panel' : 'Unlock Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Platform Governance · Authorized Administrator
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-1">
            Admin Console
          </h1>
        </div>
        {overview && (
          <button
            type="button"
            onClick={() => void handleToggleModeration()}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:border-neutral-900 dark:hover:border-white cursor-pointer"
          >
            Upload moderation: {overview.settings.moderationRequired ? 'Manual review ON' : 'Auto-approve ON'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-x-auto w-fit">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'media', label: `Media (${media.length})` },
          { id: 'complaints', label: `Complaints (${complaints.filter((c) => c.status === 'open').length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-[#1C1C21] text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Total users</p>
            <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatCompactNumber(overview.stats.totalUsers)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Active assets</p>
            <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatCompactNumber(overview.stats.totalMedia)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Pending review</p>
            <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatCompactNumber(overview.stats.pendingMedia)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Total downloads</p>
            <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatCompactNumber(overview.stats.totalDownloads)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Open complaints</p>
            <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatCompactNumber(overview.stats.openComplaints)}</p>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
              <tr>
                <th className="text-left px-5 py-3 font-medium">User</th>
                <th className="text-left px-4 py-3 font-medium">Role</th>
                <th className="text-right px-4 py-3 font-medium">Uploads</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-5 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-neutral-950 dark:text-white">{u.displayName}</p>
                    <p className="text-xs text-neutral-500">@{u.username} · {u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize">{u.role}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{u.uploadsCount}</td>
                  <td className="px-4 py-3 text-xs capitalize">{u.status}</td>
                  <td className="px-5 py-3 text-right">
                    {u.id !== user.id && (
                      <button
                        type="button"
                        onClick={() => void handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                        className="text-xs font-medium text-[#D9381E] hover:underline cursor-pointer"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Restore'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'media' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Asset</th>
                <th className="text-left px-4 py-3 font-medium">Creator</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Downloads</th>
                <th className="text-right px-5 py-3 font-medium">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {media.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3 font-medium text-neutral-950 dark:text-white">{m.title}</td>
                  <td className="px-4 py-3 text-xs text-neutral-500">@{m.creatorUsername}</td>
                  <td className="px-4 py-3 text-xs capitalize">{m.status}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{m.downloads}</td>
                  <td className="px-5 py-3 text-right space-x-3 text-xs whitespace-nowrap">
                    {m.status !== 'approved' && (
                      <button type="button" onClick={() => void handleMediaStatus(m.id, 'approved')} className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer">
                        Approve
                      </button>
                    )}
                    {m.status !== 'removed' && (
                      <button type="button" onClick={() => void handleMediaStatus(m.id, 'removed')} className="text-[#D9381E] hover:underline cursor-pointer">
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'complaints' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Asset</th>
                <th className="text-left px-4 py-3 font-medium">Reporter &amp; Reason</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-5 py-3 font-medium">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {complaints.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 text-xs text-neutral-500 whitespace-nowrap">{formatShortDate(c.createdAt)}</td>
                  <td className="px-4 py-3 font-medium">{c.mediaTitle}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-neutral-900 dark:text-white">{c.reporterName} ({c.reporterEmail})</p>
                    <p className="text-neutral-500">{c.reason}</p>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize">{c.status}</td>
                  <td className="px-5 py-3 text-right space-x-3 text-xs whitespace-nowrap">
                    {c.status === 'open' && (
                      <>
                        <button type="button" onClick={() => void handleComplaintStatus(c.id, 'upheld')} className="text-[#D9381E] hover:underline cursor-pointer">
                          Uphold &amp; remove
                        </button>
                        <button type="button" onClick={() => void handleComplaintStatus(c.id, 'dismissed')} className="text-neutral-600 dark:text-neutral-400 hover:underline cursor-pointer">
                          Dismiss
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
