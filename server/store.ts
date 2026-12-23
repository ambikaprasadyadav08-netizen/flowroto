import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type UserRole = 'creator' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type MediaType = 'photo' | 'wallpaper' | 'png' | 'video';
export type MediaStatus = 'approved' | 'pending' | 'removed';
export type ComplaintStatus = 'open' | 'upheld' | 'dismissed';

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  passwordHash: string;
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

export interface MediaRecord {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  type: MediaType;
  category: string;
  tags: string[];
  resolution: string;
  aspectRatio: string;
  mimeType: string;
  format: string;
  fileSizeBytes: number;
  durationSec?: number;
  storageKind: 'builtin' | 'upload';
  fileName: string;
  previewUrl: string;
  status: MediaStatus;
  views: number;
  downloads: number;
  isTrending?: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface CollectionRecord {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  mediaIds: string[];
  coverMediaId: string;
  isDemo?: boolean;
}

export interface ComplaintRecord {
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

export interface StoreSettings {
  adminPasscodeHash?: string;
  adminClaimedByUserId?: string;
  adminClaimedAt?: string;
  moderationRequired: boolean;
}

export interface DatabaseSchema {
  users: UserRecord[];
  media: MediaRecord[];
  collections: CollectionRecord[];
  complaints: ComplaintRecord[];
  settings: StoreSettings;
}

export const CATEGORIES = [
  'Nature',
  'Architecture',
  'Design Assets',
  'Urban & Night',
  'Lifestyle',
  'Aerial & Ocean',
  'Abstract',
  'Technology',
  'Travel',
  'Food & Drink',
];

export const RESOLUTIONS = ['HD (1080p)', '2K (1440p)', '4K (3840p)', '5K+', 'Transparent PNG'];

const ROOT_DIR = process.cwd();
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
export const BUILTIN_IMAGES_DIR = path.resolve(ROOT_DIR, 'src', 'assets', 'images');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();

export function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hexKey] = storedHash.split(':');
  if (!salt || !hexKey) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexKey, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashIp(ip: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(ip || 'unknown').digest('hex').slice(0, 24);
}

export interface SessionPayload {
  userId: string;
  role: UserRole;
  jti: string;
  exp: number;
}

export function signSessionToken(userId: string, role: UserRole): string {
  const payload: SessionPayload = {
    userId,
    role,
    jti: crypto.randomUUID(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    if (!timingSafeStringMatch(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.userId || !payload.jti || !payload.exp || payload.exp < Date.now()) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(jti: string) {
  revokedTokenIds.add(jti);
  if (revokedTokenIds.size > 10000) {
    const first = revokedTokenIds.values().next().value;
    if (first) revokedTokenIds.delete(first);
  }
}

export function resolveSafeChild(baseDir: string, fileName: string): string | null {
  if (!fileName || fileName.includes('\0')) return null;
  const normalized = path.basename(fileName);
  const resolved = path.resolve(baseDir, normalized);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

function createInitialSeed(): DatabaseSchema {
  const now = Date.now();
  const day = 86400000;

  const users: UserRecord[] = [
    {
      id: 'creator_arjun',
      username: 'arjun.lens',
      displayName: 'Arjun Menon',
      email: 'arjun.demo@mediashare.example',
      passwordHash: '',
      role: 'creator',
      status: 'active',
      bio: 'Alpine landscape photographer and aerial cinematographer capturing light across the Himalayas and Swiss Alps.',
      location: 'Bengaluru, India',
      avatarColor: '#1E3A5F',
      followersCount: 4280,
      followingIds: [],
      isDemo: true,
      createdAt: new Date(now - 95 * day).toISOString(),
    },
    {
      id: 'creator_elena',
      username: 'elena.forms',
      displayName: 'Elena Lindqvist',
      email: 'elena.demo@mediashare.example',
      passwordHash: '',
      role: 'creator',
      status: 'active',
      bio: 'Minimalist architecture, brutalist shadow studies, and serene Scandinavian ceramic still-lifes.',
      location: 'Stockholm, Sweden',
      avatarColor: '#524942',
      followersCount: 3190,
      followingIds: [],
      isDemo: true,
      createdAt: new Date(now - 82 * day).toISOString(),
    },
    {
      id: 'creator_kenji',
      username: 'kenji.frames',
      displayName: 'Kenji Takahashi',
      email: 'kenji.demo@mediashare.example',
      passwordHash: '',
      role: 'creator',
      status: 'active',
      bio: 'Twilight street documentation, mobile 4K wallpapers, and isolated studio botanical cutouts for designers.',
      location: 'Kyoto, Japan',
      avatarColor: '#7C2D12',
      followersCount: 5410,
      followingIds: [],
      isDemo: true,
      createdAt: new Date(now - 110 * day).toISOString(),
    },
  ];

  const media: MediaRecord[] = [
    {
      id: 'med_alpine_dawn',
      creatorId: 'creator_arjun',
      title: 'First Light Over Alpine Cloud Sea',
      description: 'Snow-dusted high alpine ridge illuminated by crisp amber sunrise above a dense inversion cloud layer. Shot on medium format for ultra-wide 4K displays.',
      type: 'wallpaper',
      category: 'Nature',
      tags: ['mountains', 'sunrise', 'alpine', '4k', 'clouds', 'landscape', 'wallpaper', 'snow'],
      resolution: '4K (3840p)',
      aspectRatio: '16:9',
      mimeType: 'image/jpeg',
      format: 'JPG',
      fileSizeBytes: 6420190,
      storageKind: 'builtin',
      fileName: 'hero_alpine_dawn_1798025069722.jpg',
      previewUrl: '/src/assets/images/hero_alpine_dawn_1798025069722.jpg',
      status: 'approved',
      views: 18420,
      downloads: 3420,
      isTrending: true,
      isDemo: true,
      createdAt: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'med_brutalist_spiral',
      creatorId: 'creator_elena',
      title: 'Concrete Spiral Staircase in Afternoon Sun',
      description: 'Sculptural minimalist concrete spiral staircase sliced by late-afternoon directional light. Ideal for editorial layouts, architectural portfolios, and vertical prints.',
      type: 'photo',
      category: 'Architecture',
      tags: ['architecture', 'minimal', 'concrete', 'staircase', 'shadows', 'editorial', 'monochrome'],
      resolution: '5K+',
      aspectRatio: '3:4',
      mimeType: 'image/jpeg',
      format: 'JPG',
      fileSizeBytes: 4812030,
      storageKind: 'builtin',
      fileName: 'media_brutalist_arch_1798025069951.jpg',
      previewUrl: '/src/assets/images/media_brutalist_arch_1798025069951.jpg',
      status: 'approved',
      views: 12910,
      downloads: 2145,
      isTrending: true,
      isDemo: true,
      createdAt: new Date(now - 6 * day).toISOString(),
    },
    {
      id: 'med_botanical_cutout',
      creatorId: 'creator_kenji',
      title: 'Monstera & Eucalyptus Botanical Cutout',
      description: 'Studio-isolated monstera leaf paired with dried silver-dollar eucalyptus branch on a clean cutout background ready for mockups, invitations, and packaging.',
      type: 'png',
      category: 'Design Assets',
      tags: ['png', 'botanical', 'monstera', 'eucalyptus', 'cutout', 'isolated', 'mockup', 'leaf'],
      resolution: 'Transparent PNG',
      aspectRatio: '1:1',
      mimeType: 'image/jpeg',
      format: 'PNG',
      fileSizeBytes: 2914080,
      storageKind: 'builtin',
      fileName: 'media_botanical_png_1798025069990.jpg',
      previewUrl: '/src/assets/images/media_botanical_png_1798025069990.jpg',
      status: 'approved',
      views: 15640,
      downloads: 2890,
      isTrending: true,
      isDemo: true,
      createdAt: new Date(now - 4 * day).toISOString(),
    },
    {
      id: 'med_kyoto_lanterns',
      creatorId: 'creator_kenji',
      title: 'Rain-Washed Lantern Alley at Twilight',
      description: 'Vertical twilight photograph of a quiet cobblestone lane lined with warm amber paper lanterns reflecting on wet stone. Framed natively for modern phone wallpapers.',
      type: 'wallpaper',
      category: 'Urban & Night',
      tags: ['kyoto', 'night', 'rain', 'lanterns', 'mobile wallpaper', 'street', 'amber', '9:16'],
      resolution: '4K (3840p)',
      aspectRatio: '9:16',
      mimeType: 'image/jpeg',
      format: 'JPG',
      fileSizeBytes: 5194320,
      storageKind: 'builtin',
      fileName: 'media_neon_rain_street_1798025070542.jpg',
      previewUrl: '/src/assets/images/media_neon_rain_street_1798025070542.jpg',
      status: 'approved',
      views: 21380,
      downloads: 4120,
      isTrending: true,
      isDemo: true,
      createdAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'med_ceramic_travertine',
      creatorId: 'creator_elena',
      title: 'Stoneware Ceramics on Travertine Table',
      description: 'Matte handmade stoneware bowls and tall glazed carafe styled with muted greenery in soft diffused north window light. Built for brand editorials and calm interiors.',
      type: 'photo',
      category: 'Lifestyle',
      tags: ['ceramics', 'travertine', 'interior', 'minimal', 'still life', 'pottery', 'craft'],
      resolution: '4K (3840p)',
      aspectRatio: '4:3',
      mimeType: 'image/jpeg',
      format: 'JPG',
      fileSizeBytes: 3890140,
      storageKind: 'builtin',
      fileName: 'media_ceramic_studio_1798025068104.jpg',
      previewUrl: '/src/assets/images/media_ceramic_studio_1798025068104.jpg',
      status: 'approved',
      views: 9820,
      downloads: 1640,
      isTrending: false,
      isDemo: true,
      createdAt: new Date(now - 9 * day).toISOString(),
    },
    {
      id: 'med_basalt_waves',
      creatorId: 'creator_arjun',
      title: 'Atlantic Surf Against Volcanic Basalt Cliffs',
      description: 'Aerial drone clip preview capturing deep teal ocean swells breaking across rugged black volcanic coastline under overcast Nordic light.',
      type: 'video',
      category: 'Aerial & Ocean',
      tags: ['aerial', 'ocean', 'waves', 'drone', 'coast', 'video', 'basalt', '4k'],
      resolution: '4K (3840p)',
      aspectRatio: '16:9',
      mimeType: 'image/jpeg',
      format: 'MP4',
      fileSizeBytes: 18420900,
      durationSec: 18,
      storageKind: 'builtin',
      fileName: 'media_coastal_aerial_1798025071125.jpg',
      previewUrl: '/src/assets/images/media_coastal_aerial_1798025071125.jpg',
      status: 'approved',
      views: 14190,
      downloads: 2380,
      isTrending: true,
      isDemo: true,
      createdAt: new Date(now - 1 * day).toISOString(),
    },
  ];

  const collections: CollectionRecord[] = [
    {
      id: 'col_quiet_light',
      title: 'Quiet Architecture & Form',
      subtitle: 'Light studies, stone, and serene interiors',
      description: 'Curated editorial frames balancing pale travertine, poured concrete, and soft north light.',
      category: 'Architecture',
      mediaIds: ['med_brutalist_spiral', 'med_ceramic_travertine'],
      coverMediaId: 'med_brutalist_spiral',
      isDemo: true,
    },
    {
      id: 'col_4k_horizons',
      title: '4K Horizons & Wallpapers',
      subtitle: 'Desktop and mobile displays at native clarity',
      description: 'High-resolution alpine peaks, wet twilight alleys, and basalt coastlines ready for any screen.',
      category: 'Nature',
      mediaIds: ['med_alpine_dawn', 'med_kyoto_lanterns', 'med_basalt_waves'],
      coverMediaId: 'med_alpine_dawn',
      isDemo: true,
    },
    {
      id: 'col_designer_kit',
      title: 'Creator Design Assets',
      subtitle: 'Clean cutouts and motion backgrounds',
      description: 'Isolated botanical elements and moody textures prepared for rapid layout compositing.',
      category: 'Design Assets',
      mediaIds: ['med_botanical_cutout', 'med_basalt_waves'],
      coverMediaId: 'med_botanical_cutout',
      isDemo: true,
    },
  ];

  const complaints: ComplaintRecord[] = [
    {
      id: 'cmp_demo_1',
      mediaId: 'med_kyoto_lanterns',
      mediaTitle: 'Rain-Washed Lantern Alley at Twilight',
      reporterEmail: 'rights.notice@example.org',
      reporterName: 'Sample Rights Reviewer',
      reason: 'Ownership verification inquiry (sample record)',
      evidence: 'Sample copyright moderation entry to preview the admin review workflow.',
      status: 'open',
      createdAt: new Date(now - 2 * day).toISOString(),
    },
  ];

  return {
    users,
    media,
    collections,
    complaints,
    settings: {
      moderationRequired: false,
    },
  };
}

let dbCache: DatabaseSchema | null = null;

function migrateStore(raw: Record<string, unknown>): DatabaseSchema {
  const users = Array.isArray(raw.users) ? (raw.users as UserRecord[]) : [];
  const media = Array.isArray(raw.media)
    ? (raw.media as Array<MediaRecord & { adViews?: number }>).map(({ adViews: _a, ...rest }) => rest)
    : [];
  const collections = Array.isArray(raw.collections) ? (raw.collections as CollectionRecord[]) : [];
  const complaints = Array.isArray(raw.complaints) ? (raw.complaints as ComplaintRecord[]) : [];
  const settings = (raw.settings && typeof raw.settings === 'object'
    ? raw.settings
    : { moderationRequired: false }) as StoreSettings;

  return { users, media, collections, complaints, settings };
}

export function loadStore(): DatabaseSchema {
  if (dbCache) return dbCache;
  ensureDirectories();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Record<string, unknown>;
      if (raw && Array.isArray(raw.users) && Array.isArray(raw.media)) {
        dbCache = migrateStore(raw);
        if ('revenueLedger' in raw || 'withdrawals' in raw || 'adSessions' in raw) {
          saveStore(dbCache);
        }
        return dbCache;
      }
    } catch {
      // Fall back to fresh seed if file is unreadable
    }
  }
  dbCache = createInitialSeed();
  saveStore(dbCache);
  return dbCache;
}

export function saveStore(store: DatabaseSchema) {
  ensureDirectories();
  dbCache = store;
  const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function publicUser(u: UserRecord) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    status: u.status,
    bio: u.bio,
    location: u.location,
    avatarColor: u.avatarColor,
    avatarUrl: u.avatarUrl,
    followersCount: u.followersCount,
    isDemo: Boolean(u.isDemo),
    createdAt: u.createdAt,
  };
}
