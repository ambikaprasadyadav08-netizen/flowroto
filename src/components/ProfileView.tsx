import { ArrowLeft, Download, Edit3, MapPin, Upload } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, formatCompactNumber, getInitials } from '../lib/api';
import { MediaImage } from '../lib/mediaFallback';
import { AuthUser, CreatorDetail, MediaItem } from '../types';

interface ProfileViewProps {
  creatorId: string;
  currentUser: AuthUser | null;
  onBack: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onToggleFollow: (creatorId: string) => void;
  onOpenUpload: () => void;
  onOpenDashboard: () => void;
  onProfileUpdated: (user: AuthUser) => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

export function ProfileView({
  creatorId,
  currentUser,
  onBack,
  onSelectMedia,
  onToggleFollow,
  onOpenUpload,
  onOpenDashboard,
  onProfileUpdated,
  onToast,
}: ProfileViewProps) {
  const [creator, setCreator] = useState<CreatorDetail | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ creator: CreatorDetail; media: MediaItem[] }>(
        `/api/creators/${encodeURIComponent(creatorId)}`
      );
      setCreator(res.creator);
      setMedia(res.media);
      setDisplayName(res.creator.displayName);
      setBio(res.creator.bio);
      setLocation(res.creator.location);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load creator profile.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatorId, currentUser?.id]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio, location }),
      });
      onProfileUpdated(res.user);
      setEditing(false);
      onToast('Profile updated.', 'success');
      void fetchProfile();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-44 rounded-2xl bg-neutral-200/70 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  if (!creator) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <p className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">Creator not found</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm cursor-pointer">
          Back to Explore
        </button>
      </div>
    );
  }

  const isFollowing = Boolean(currentUser?.followingIds.includes(creator.id));

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Profile Header */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            className="w-20 h-20 rounded-2xl text-white font-display text-2xl font-semibold flex items-center justify-center shrink-0"
            style={{ backgroundColor: creator.avatarColor }}
          >
            {getInitials(creator.displayName)}
          </div>
          <div className="space-y-1.5 max-w-xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              {creator.displayName}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-2">
              <span>@{creator.username}</span>
              {creator.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {creator.location}
                  </span>
                </>
              )}
            </p>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {creator.bio || 'Independent creator sharing high-resolution assets on MediaShare.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {creator.isSelf ? (
            <>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-white cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit profile
              </button>
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-white cursor-pointer"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D9381E] text-white text-sm font-medium cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Upload
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onToggleFollow(creator.id);
                setCreator((prev) =>
                  prev
                    ? {
                        ...prev,
                        followersCount: isFollowing
                          ? Math.max(0, prev.followersCount - 1)
                          : prev.followersCount + 1,
                      }
                    : prev
                );
              }}
              className={`px-5 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                isFollowing
                  ? 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                  : 'border-transparent bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Profile Editor */}
      {editing && creator.isSelf && (
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">Edit profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">Display name</label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">Bio</label>
              <textarea
                rows={2}
                maxLength={260}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white resize-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#D9381E] text-white text-sm font-medium cursor-pointer">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      )}

      {/* Public Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Uploads</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(creator.uploadsCount)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Followers</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(creator.followersCount)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total downloads</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums mt-1">
            {formatCompactNumber(creator.totalDownloads)}
          </p>
        </div>
      </div>

      {/* Uploaded Media Masonry */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
          Uploaded Media
        </h2>
        {media.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
            No uploads published yet.
          </div>
        ) : (
          <div className="masonry-grid">
            {media.map((item) => (
              <article key={item.id} className="masonry-item">
                <button
                  type="button"
                  onClick={() => onSelectMedia(item)}
                  className="group relative block w-full text-left rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 cursor-pointer"
                >
                  <div className={`aspect-[4/3] overflow-hidden ${item.type === 'png' ? 'checker-bg' : ''}`}>
                    <MediaImage src={item.previewUrl} alt={item.title} mimeType={item.mimeType} />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end text-white">
                    <p className="font-medium text-sm line-clamp-1">{item.title}</p>
                    <p className="text-xs text-white/80 inline-flex items-center gap-1 mt-0.5 tabular-nums">
                      <Download className="w-3 h-3" /> {formatCompactNumber(item.downloads)}
                    </p>
                  </div>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
