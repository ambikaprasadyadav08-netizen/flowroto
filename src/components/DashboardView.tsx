import { Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest, formatCompactNumber, formatShortDate } from '../lib/api';
import { MediaItem } from '../types';

interface DashboardData {
  stats: {
    totalUploads: number;
    totalDownloads: number;
    totalViews: number;
    followersCount: number;
  };
  media: MediaItem[];
}

interface DashboardViewProps {
  onOpenUpload: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

export function DashboardView({ onOpenUpload, onSelectMedia, onToast }: DashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'media'>('overview');

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<DashboardData>('/api/creator/dashboard');
      setData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDeleteMedia = async (id: string) => {
    try {
      await apiRequest(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('Media removed.', 'success');
      void fetchDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete media.', 'error');
    }
  };

  if (loading || !data) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-10 w-60 rounded-lg bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const maxDownloads = Math.max(1, ...data.media.map((m) => m.downloads));

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Creator Workspace
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-1">
            Creator Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Upload new media
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total uploads</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(data.stats.totalUploads)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total views</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(data.stats.totalViews)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total downloads</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(data.stats.totalDownloads)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Followers</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(data.stats.followersCount)}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-x-auto w-fit">
        {[
          { id: 'overview', label: 'Performance' },
          { id: 'media', label: `My Media (${data.media.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-white dark:bg-[#1C1C21] text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Performance Tab */}
      {tab === 'overview' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
              Downloads by asset
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Relative download activity across your uploaded photos, wallpapers, PNGs, and videos.
            </p>
          </div>
          {data.media.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Upload your first photo, wallpaper, PNG, or short video to start tracking views and downloads.
              </p>
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-4 py-2 rounded-lg bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-sm font-medium cursor-pointer"
              >
                Upload first asset
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {data.media.slice(0, 8).map((item) => {
                const pct = Math.max(4, Math.round((item.downloads / maxDownloads) * 100));
                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectMedia(item)}
                        className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline truncate cursor-pointer text-left"
                      >
                        {item.title}
                      </button>
                      <span className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                        {item.downloads} downloads · {item.views} views
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D9381E] dark:bg-[#F05237]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* My Media Tab */}
      {tab === 'media' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-hidden">
          {data.media.length === 0 ? (
            <div className="py-14 text-center space-y-3 px-6">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">You have not uploaded any media yet.</p>
              <button type="button" onClick={onOpenUpload} className="px-4 py-2 rounded-lg bg-[#D9381E] text-white text-sm font-medium cursor-pointer">
                Upload Media
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Title</th>
                    <th className="text-left px-4 py-3 font-medium">Format</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Views</th>
                    <th className="text-right px-4 py-3 font-medium">Downloads</th>
                    <th className="text-right px-5 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {data.media.map((m) => (
                    <tr key={m.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/50">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectMedia(m)}
                          className="font-medium text-neutral-950 dark:text-white hover:underline text-left cursor-pointer"
                        >
                          {m.title}
                        </button>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {m.category} · {formatShortDate(m.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600 dark:text-neutral-400">
                        {m.format} · {m.type}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-neutral-700 dark:text-neutral-300">
                        {m.status}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.views}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.downloads}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteMedia(m.id)}
                          aria-label={`Delete ${m.title}`}
                          className="p-1.5 text-neutral-500 hover:text-[#D9381E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
