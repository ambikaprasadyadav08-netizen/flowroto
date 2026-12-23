export type UserRole = 'creator' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type MediaType = 'photo' | 'wallpaper' | 'png' | 'video';
export type MediaStatus = 'approved' | 'pending' | 'removed';
export type ComplaintStatus = 'open' | 'upheld' | 'dismissed';

export type ActiveView = 'explore' | 'collections' | 'creators' | 'profile' | 'dashboard' | 'admin';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  bio: string;
  location: string;
  avatarColor: string;
  avatarUrl?: string;
  followersCount: number;
  followingIds: string[];
  isDemo?: boolean;
  createdAt: string;
}

export interface MediaItem {
  id: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarColor: string;
  creatorFollowersCount: number;
  title: string;
  description: string;
  type: MediaType;
  category: string;
  tags: string[];
  resolution: string;
  aspectRatio: string;
  format: string;
  mimeType: string;
  fileSizeBytes: number;
  durationSec?: number;
  previewUrl: string;
  status: MediaStatus;
  views: number;
  downloads: number;
  isTrending: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface CollectionItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  count: number;
  coverUrl: string;
  previewUrls: string[];
}

export interface CreatorSummary {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  bio: string;
  location: string;
  avatarColor: string;
  followersCount: number;
  uploadsCount: number;
  totalDownloads: number;
  sampleThumbnails: string[];
  isDemo?: boolean;
  createdAt: string;
}

export interface CreatorDetail extends Omit<CreatorSummary, 'sampleThumbnails'> {
  isFollowing: boolean;
  isSelf: boolean;
}

export interface AppConfig {
  categories: string[];
  resolutions: string[];
  maxUploadMb: number;
}

export interface ComplaintItem {
  id: string;
  mediaId: string;
  mediaTitle: string;
  reporterEmail: string;
  reporterName: string;
  reason: string;
  evidence: string;
  status: ComplaintStatus;
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
}
