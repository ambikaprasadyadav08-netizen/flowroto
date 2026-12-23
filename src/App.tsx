import { useCallback, useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MediaModal } from './components/MediaModal';
import { ProfileView } from './components/ProfileView';
import { UploadModal } from './components/UploadModal';
import { apiRequest, setAuthToken } from './lib/api';
import {
  ActiveView,
  AppConfig,
  AuthUser,
  CollectionItem,
  CreatorSummary,
  MediaItem,
  MediaType,
} from './types';

interface ToastState {
  message: string;
  kind: 'success' | 'error' | 'info';
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('mediashare_theme') === 'dark';
  });

  const [activeView, setActiveView] = useState<ActiveView>('explore');
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [creators, setCreators] = useState<CreatorSummary[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<'all' | MediaType>('all');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeResolution, setActiveResolution] = useState('all');
  const [activeSort, setActiveSort] = useState<'trending' | 'latest' | 'downloads'>('trending');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keep Tailwind v4 .dark class synced with theme state
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    window.localStorage.setItem('mediashare_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Load initial config, collections, creators
  const loadDirectoryData = useCallback(async () => {
    try {
      const [cfg, colsRes, crRes] = await Promise.all([
        apiRequest<AppConfig>('/api/config'),
        apiRequest<{ collections: CollectionItem[] }>('/api/collections'),
        apiRequest<{ creators: CreatorSummary[] }>('/api/creators'),
      ]);
      setConfig(cfg);
      setCollections(colsRes.collections);
      setCreators(crRes.creators);
    } catch {
      showToast('Could not connect to MediaShare server.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    void loadDirectoryData();
  }, [loadDirectoryData]);

  // Fetch filtered media
  const fetchMedia = useCallback(async () => {
    setLoadingMedia(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (activeType !== 'all') params.set('type', activeType);
      if (activeCategory !== 'all') params.set('category', activeCategory);
      if (activeResolution !== 'all') params.set('resolution', activeResolution);
      if (activeSort) params.set('sort', activeSort);
      if (activeCollectionId) params.set('collectionId', activeCollectionId);

      const res = await apiRequest<{ items: MediaItem[] }>(`/api/media?${params.toString()}`);
      setMedia(res.items);
    } catch {
      showToast('Failed to load media catalog.', 'error');
    } finally {
      setLoadingMedia(false);
    }
  }, [searchQuery, activeType, activeCategory, activeResolution, activeSort, activeCollectionId, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchMedia();
    }, 150);
    return () => window.clearTimeout(t);
  }, [fetchMedia]);

  const handleOpenUpload = () => {
    if (!user) {
      setAuthModalMode('login');
      showToast('Please sign in or create an account to upload media.', 'info');
      return;
    }
    setShowUpload(true);
  };

  const handleNavigate = (view: ActiveView) => {
    if (view === 'dashboard' && !user) {
      setAuthModalMode('login');
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCreator = (creatorId: string) => {
    setSelectedCreatorId(creatorId);
    setActiveView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFollow = async (creatorId: string) => {
    if (!user) {
      setAuthModalMode('login');
      return;
    }
    try {
      const res = await apiRequest<{ following: boolean; followersCount: number }>(
        `/api/creators/${encodeURIComponent(creatorId)}/follow`,
        { method: 'POST' }
      );
      setUser((prev) => {
        if (!prev) return prev;
        const nextIds = res.following
          ? Array.from(new Set([...prev.followingIds, creatorId]))
          : prev.followingIds.filter((id) => id !== creatorId);
        return { ...prev, followingIds: nextIds };
      });
      setCreators((prev) =>
        prev.map((c) => (c.id === creatorId ? { ...c, followersCount: res.followersCount } : c))
      );
      showToast(res.following ? 'Following creator.' : 'Unfollowed creator.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update follow status.', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on sign out
    }
    setAuthToken(null);
    setUser(null);
    if (activeView === 'dashboard' || activeView === 'admin') {
      setActiveView('explore');
    }
    showToast('Signed out.', 'info');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111113] dark:bg-[#0A0A0C] dark:text-[#F4F4F6] transition-colors">
      <Header
        activeView={activeView}
        user={user}
        darkMode={darkMode}
        onNavigate={handleNavigate}
        onOpenUpload={handleOpenUpload}
        onOpenAuth={setAuthModalMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onLogout={() => void handleLogout()}
        onOpenMyProfile={() => {
          if (user) handleSelectCreator(user.id);
        }}
      />

      <main className="flex-1">
        {(activeView === 'explore' || activeView === 'collections' || activeView === 'creators') && (
          <HomeView
            mode={activeView}
            config={config}
            user={user}
            media={media}
            loading={loadingMedia}
            collections={collections}
            creators={creators}
            darkMode={darkMode}
            searchQuery={searchQuery}
            activeType={activeType}
            activeCategory={activeCategory}
            activeResolution={activeResolution}
            activeSort={activeSort}
            activeCollectionId={activeCollectionId}
            onSearchChange={setSearchQuery}
            onTypeChange={setActiveType}
            onCategoryChange={setActiveCategory}
            onResolutionChange={setActiveResolution}
            onSortChange={setActiveSort}
            onSelectCollection={(id) => {
              setActiveCollectionId(id);
              if (id) setActiveView('explore');
            }}
            onSelectMedia={setSelectedMedia}
            onSelectCreator={handleSelectCreator}
            onToggleFollow={(id) => void handleToggleFollow(id)}
            onOpenUpload={handleOpenUpload}
            onOpenAuth={setAuthModalMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
          />
        )}

        {activeView === 'profile' && selectedCreatorId && (
          <ProfileView
            creatorId={selectedCreatorId}
            currentUser={user}
            onBack={() => handleNavigate('explore')}
            onSelectMedia={setSelectedMedia}
            onToggleFollow={(id) => void handleToggleFollow(id)}
            onOpenUpload={handleOpenUpload}
            onOpenDashboard={() => handleNavigate('dashboard')}
            onProfileUpdated={setUser}
            onToast={showToast}
          />
        )}

        {activeView === 'dashboard' && user && (
          <DashboardView
            onOpenUpload={handleOpenUpload}
            onSelectMedia={setSelectedMedia}
            onToast={showToast}
          />
        )}

        {activeView === 'admin' && (
          <AdminView
            user={user}
            onUserUpdated={setUser}
            onOpenAuth={setAuthModalMode}
            onToast={showToast}
          />
        )}
      </main>

      <Footer
        darkMode={darkMode}
        onNavigate={handleNavigate}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onOpenUpload={handleOpenUpload}
        onOpenAuth={setAuthModalMode}
      />

      {/* Modals */}
      {selectedMedia && (
        <MediaModal
          item={selectedMedia}
          user={user}
          onClose={() => setSelectedMedia(null)}
          onSelectCreator={handleSelectCreator}
          onDownloaded={() => {
            void fetchMedia();
            void loadDirectoryData();
          }}
          onToast={showToast}
        />
      )}

      {showUpload && user && (
        <UploadModal
          config={config}
          onClose={() => setShowUpload(false)}
          onUploaded={(_item, moderationPending) => {
            setShowUpload(false);
            void fetchMedia();
            void loadDirectoryData();
            showToast(
              moderationPending
                ? 'Uploaded! Awaiting admin approval before appearing publicly.'
                : 'Media published to MediaShare!',
              'success'
            );
          }}
        />
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={(authedUser) => {
            setUser(authedUser);
            setAuthModalMode(null);
            showToast(`Welcome, ${authedUser.displayName}.`, 'success');
          }}
        />
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border text-sm font-medium shadow-lg transition-all ${
            toast.kind === 'error'
              ? 'bg-[#D9381E] text-white border-[#BF2F18]'
              : toast.kind === 'success'
              ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 border-neutral-800 dark:border-neutral-200'
              : 'bg-white text-neutral-900 dark:bg-[#19191E] dark:text-white border-neutral-200 dark:border-neutral-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
