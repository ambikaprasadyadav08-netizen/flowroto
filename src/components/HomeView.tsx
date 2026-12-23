import { ArrowRight, Download, Moon, Play, Search, Sun, Upload, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { formatCompactNumber, getInitials } from '../lib/api';
import { MediaImage } from '../lib/mediaFallback';
import { AppConfig, AuthUser, CollectionItem, CreatorSummary, MediaItem, MediaType } from '../types';

interface HomeViewProps {
  mode: 'explore' | 'collections' | 'creators';
  config: AppConfig | null;
  user: AuthUser | null;
  media: MediaItem[];
  loading: boolean;
  collections: CollectionItem[];
  creators: CreatorSummary[];
  darkMode: boolean;
  searchQuery: string;
  activeType: 'all' | MediaType;
  activeCategory: string;
  activeResolution: string;
  activeSort: 'trending' | 'latest' | 'downloads';
  activeCollectionId: string | null;
  onSearchChange: (q: string) => void;
  onTypeChange: (t: 'all' | MediaType) => void;
  onCategoryChange: (c: string) => void;
  onResolutionChange: (r: string) => void;
  onSortChange: (s: 'trending' | 'latest' | 'downloads') => void;
  onSelectCollection: (id: string | null) => void;
  onSelectMedia: (item: MediaItem) => void;
  onSelectCreator: (id: string) => void;
  onToggleFollow: (creatorId: string) => void;
  onOpenUpload: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onToggleTheme: () => void;
}

const ASPECT_CLASS: Record<string, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '3:4': 'aspect-[3/4]',
  '9:16': 'aspect-[9/16]',
};

export function HomeView({
  mode,
  config,
  user,
  media,
  loading,
  collections,
  creators,
  darkMode,
  searchQuery,
  activeType,
  activeCategory,
  activeResolution,
  activeSort,
  activeCollectionId,
  onSearchChange,
  onTypeChange,
  onCategoryChange,
  onResolutionChange,
  onSortChange,
  onSelectCollection,
  onSelectMedia,
  onSelectCreator,
  onToggleFollow,
  onOpenUpload,
  onOpenAuth,
  onToggleTheme,
}: HomeViewProps) {
  const [draftQuery, setDraftQuery] = useState(searchQuery);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchChange(draftQuery);
  };

  const clearAllFilters = () => {
    setDraftQuery('');
    onSearchChange('');
    onTypeChange('all');
    onCategoryChange('all');
    onResolutionChange('all');
    onSelectCollection(null);
  };

  const activeCollection = activeCollectionId
    ? collections.find((c) => c.id === activeCollectionId)
    : null;

  const hasActiveFilter =
    Boolean(searchQuery) ||
    activeType !== 'all' ||
    activeCategory !== 'all' ||
    activeResolution !== 'all' ||
    Boolean(activeCollectionId);

  const typeTabs: Array<{ value: 'all' | MediaType; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'photo', label: 'Photos' },
    { value: 'wallpaper', label: 'Wallpapers' },
    { value: 'png', label: 'PNG Assets' },
    { value: 'video', label: 'Videos' },
  ];

  // Dedicated Collections View
  if (mode === 'collections') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance">
            Featured Collections
          </h1>
          <p className="text-base text-neutral-600 dark:text-neutral-400">
            Curated groups of photography, 4K wallpapers, isolated PNG cutouts, and aerial footage.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => onSelectCollection(col.id)}
              className="group text-left rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-hidden transition-colors hover:border-neutral-300 dark:hover:border-neutral-700 cursor-pointer flex flex-col"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                <MediaImage
                  src={col.coverUrl}
                  alt={col.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {col.category} · {col.count} assets
                  </p>
                  <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
                    {col.title}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">
                    {col.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D9381E] dark:text-[#F05237]">
                  Browse collection <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Dedicated Creators Directory View
  if (mode === 'creators') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance">
              Popular Creators
            </h1>
            <p className="text-base text-neutral-600 dark:text-neutral-400">
              Photographers, designers, and cinematographers sharing free high-resolution assets with the MediaShare community.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Become a creator
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {creators.map((creator) => {
            const isFollowing = Boolean(user?.followingIds.includes(creator.id));
            return (
              <div
                key={creator.id}
                className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectCreator(creator.id)}
                      className="flex items-center gap-3.5 text-left cursor-pointer group min-w-0"
                    >
                      <div
                        className="w-12 h-12 rounded-xl text-white font-display font-semibold text-base flex items-center justify-center shrink-0"
                        style={{ backgroundColor: creator.avatarColor }}
                      >
                        {getInitials(creator.displayName)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-semibold text-neutral-950 dark:text-white truncate group-hover:underline">
                          {creator.displayName}
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                          @{creator.username} · {creator.location || 'Global'}
                        </p>
                      </div>
                    </button>
                    {user?.id !== creator.id && (
                      <button
                        type="button"
                        onClick={() => onToggleFollow(creator.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isFollowing
                            ? 'border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white bg-neutral-100 dark:bg-neutral-800'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:border-neutral-900 dark:hover:border-white'
                        }`}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 min-h-[40px]">
                    {creator.bio || 'Independent contributor on MediaShare.'}
                  </p>

                  {creator.sampleThumbnails.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl overflow-hidden">
                      {creator.sampleThumbnails.map((thumb, idx) => (
                        <button
                          key={`${creator.id}-${idx}`}
                          type="button"
                          onClick={() => onSelectCreator(creator.id)}
                          className="aspect-[4/3] bg-neutral-100 dark:bg-neutral-900 overflow-hidden cursor-pointer"
                        >
                          <MediaImage src={thumb} alt={`${creator.displayName} sample ${idx + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  <span>{formatCompactNumber(creator.uploadsCount)} uploads</span>
                  <span>{formatCompactNumber(creator.followersCount)} followers</span>
                  <span>{formatCompactNumber(creator.totalDownloads)} downloads</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Primary Explore Homepage
  const heroImage =
    media.find((m) => m.id === 'med_alpine_dawn')?.previewUrl ||
    '/src/assets/images/hero_alpine_dawn_1798025069722.jpg';

  return (
    <div className="space-y-12 pb-10">
      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left typographic anchor + global search */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">
                  Free &amp; Direct Downloads · Photos, 4K Wallpapers, PNG &amp; Video
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.06] text-neutral-950 dark:text-white text-balance">
                  Visual assets crafted by creators worldwide.
                </h1>
                <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-400 max-w-xl leading-relaxed">
                  Search, preview, and download high-resolution photos, wallpapers, isolated PNG cutouts, and short videos directly—completely free and without ads.
                </p>
              </div>

              {/* Large Search Bar */}
              <form onSubmit={handleSubmit} className="w-full max-w-2xl">
                <div className="flex items-center gap-2 p-1.5 pl-4 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#121216] focus-within:border-[#D9381E] dark:focus-within:border-[#F05237] transition-colors">
                  <Search className="w-5 h-5 text-neutral-400 shrink-0" />
                  <input
                    type="search"
                    value={draftQuery}
                    onChange={(e) => {
                      setDraftQuery(e.target.value);
                      onSearchChange(e.target.value);
                    }}
                    placeholder="Search photos, 4K wallpapers, PNG cutouts, videos, or tags…"
                    aria-label="Search media"
                    className="w-full bg-transparent text-sm sm:text-base text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none py-2"
                  />
                  {draftQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftQuery('');
                        onSearchChange('');
                      }}
                      aria-label="Clear search"
                      className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Search
                  </button>
                </div>
              </form>

              {/* Inline quick actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] dark:hover:bg-[#E04228] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload media
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 text-sm font-medium hover:border-neutral-900 dark:hover:border-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign up free
                  </button>
                )}
                {!user && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="px-2 py-2 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Login
                  </button>
                )}
              </div>
            </div>

            {/* Right visual frame (matched height) */}
            <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden bg-neutral-200 dark:bg-neutral-900">
              <MediaImage
                src={heroImage}
                alt="First Light Over Alpine Cloud Sea — featured 4K wallpaper on MediaShare"
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                <p className="text-xs text-white/80">Featured 4K Wallpaper · @arjun.lens</p>
                <p className="font-display text-lg font-medium leading-snug">
                  First Light Over Alpine Cloud Sea
                </p>
              </div>
            </div>
          </div>

          {/* Full-width concise value strip below split */}
          <div className="mt-10 pt-6 border-t border-neutral-200/80 dark:border-neutral-800/80 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                {formatCompactNumber(media.length)}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Active results in current view</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                {formatCompactNumber(creators.length)}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Featured creators</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                {formatCompactNumber(collections.length)}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Curated collections</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                {config?.maxUploadMb ?? 50} MB
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Max upload per photo or clip</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar + Masonry Gallery */}
      <section id="gallery" className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Interactive segmented filter tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
            {typeTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => onTypeChange(tab.value)}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeType === tab.value
                    ? 'bg-white dark:bg-[#1C1C21] text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={activeCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#D9381E] cursor-pointer"
            >
              <option value="all">All categories</option>
              {(config?.categories || []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by resolution"
              value={activeResolution}
              onChange={(e) => onResolutionChange(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#D9381E] cursor-pointer"
            >
              <option value="all">Any resolution</option>
              <option value="hd">HD (1080p)</option>
              <option value="2k">2K (1440p)</option>
              <option value="4k">4K (3840p)</option>
              <option value="5k">5K+</option>
              <option value="transparent">Transparent PNG</option>
            </select>

            <select
              aria-label="Sort media"
              value={activeSort}
              onChange={(e) => onSortChange(e.target.value as 'trending' | 'latest' | 'downloads')}
              className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#D9381E] cursor-pointer"
            >
              <option value="trending">Trending</option>
              <option value="latest">Latest uploads</option>
              <option value="downloads">Most downloaded</option>
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {(activeCollection || hasActiveFilter) && (
          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-neutral-200/80 dark:border-neutral-800/80 text-sm">
            <p className="text-neutral-600 dark:text-neutral-400">
              {activeCollection ? (
                <>
                  Collection: <span className="font-medium text-neutral-950 dark:text-white">{activeCollection.title}</span>
                </>
              ) : (
                <>Showing filtered results</>
              )}
              {' · '}
              <span className="tabular-nums">{media.length}</span> {media.length === 1 ? 'item' : 'items'}
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-sm font-medium text-[#D9381E] dark:text-[#F05237] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Masonry Gallery */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="aspect-[4/3] rounded-2xl bg-neutral-200/70 dark:bg-neutral-900 animate-pulse"
              />
            ))}
          </div>
        ) : media.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] py-16 px-6 text-center space-y-4">
            <p className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              No matching media found
            </p>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
              Try a broader search keyword, switch categories, or upload your own photo, wallpaper, PNG, or video clip.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-white cursor-pointer"
              >
                Reset search
              </button>
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-4 py-2 rounded-lg bg-[#D9381E] text-white text-sm font-medium cursor-pointer"
              >
                Upload asset
              </button>
            </div>
          </div>
        ) : (
          <div className="masonry-grid">
            {media.map((item) => (
              <article key={item.id} className="masonry-item">
                <button
                  type="button"
                  onClick={() => onSelectMedia(item)}
                  className="group relative block w-full text-left rounded-2xl overflow-hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9381E] cursor-pointer"
                >
                  <div className={`w-full overflow-hidden ${ASPECT_CLASS[item.aspectRatio] || 'aspect-[4/3]'} ${item.type === 'png' ? 'checker-bg' : ''}`}>
                    <MediaImage
                      src={item.previewUrl}
                      alt={item.title}
                      mimeType={item.mimeType}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.025]"
                    />
                  </div>

                  {/* Subtle video affordance */}
                  {item.type === 'video' && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/65 text-white text-xs font-medium backdrop-blur-xs">
                      <Play className="w-3 h-3 fill-current" />
                      {item.durationSec ? `${item.durationSec}s` : 'Video'}
                    </span>
                  )}

                  {/* Hover scrim overlay with metadata */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-4 text-white">
                    <p className="font-display text-base font-medium leading-snug line-clamp-2">
                      {item.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="truncate">@{item.creatorUsername}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Download className="w-3.5 h-3.5" />
                        {formatCompactNumber(item.downloads)}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Quiet unboxed metadata below each masonry tile */}
                <div className="mt-2 px-0.5 flex items-baseline justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <button
                    type="button"
                    onClick={() => onSelectCreator(item.creatorId)}
                    className="font-medium text-neutral-800 dark:text-neutral-200 hover:underline truncate cursor-pointer"
                  >
                    {item.creatorDisplayName}
                  </button>
                  <span className="whitespace-nowrap shrink-0 tabular-nums">
                    {item.format} · {item.resolution.replace(' (3840p)', '').replace(' (1080p)', '').replace(' (1440p)', '')}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Featured Collections Preview */}
      {collections.length > 0 && !hasActiveFilter && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
          <div className="flex items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Featured Collections
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Editorial pairings across architecture, wallpapers, and studio cutouts.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {collections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => {
                  onSelectCollection(col.id);
                  document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="group text-left space-y-3 cursor-pointer"
              >
                <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <MediaImage
                    src={col.coverUrl}
                    alt={col.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-semibold text-neutral-950 dark:text-white group-hover:text-[#D9381E] dark:group-hover:text-[#F05237] transition-colors">
                    {col.title}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {col.category} · {col.count} assets · {col.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Popular Creators Row */}
      {creators.length > 0 && !hasActiveFilter && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-6">
          <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              Popular Creators
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Follow photographers and designers to discover their latest uploads.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {creators.slice(0, 3).map((creator) => {
              const isFollowing = Boolean(user?.followingIds.includes(creator.id));
              return (
                <div
                  key={creator.id}
                  className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-5 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCreator(creator.id)}
                    className="flex items-center gap-3.5 text-left min-w-0 cursor-pointer group"
                  >
                    <div
                      className="w-12 h-12 rounded-xl text-white font-display font-semibold text-base flex items-center justify-center shrink-0"
                      style={{ backgroundColor: creator.avatarColor }}
                    >
                      {getInitials(creator.displayName)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-neutral-950 dark:text-white truncate group-hover:underline">
                        {creator.displayName}
                      </h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate tabular-nums">
                        {formatCompactNumber(creator.followersCount)} followers · {formatCompactNumber(creator.totalDownloads)} downloads
                      </p>
                    </div>
                  </button>
                  {user?.id !== creator.id && (
                    <button
                      type="button"
                      onClick={() => onToggleFollow(creator.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isFollowing
                          ? 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:border-neutral-900 dark:hover:border-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
