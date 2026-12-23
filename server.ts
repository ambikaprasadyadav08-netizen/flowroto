import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  BUILTIN_IMAGES_DIR,
  CATEGORIES,
  ensureDirectories,
  hashIp,
  hashPassword,
  loadStore,
  MediaRecord,
  MediaType,
  publicUser,
  RESOLUTIONS,
  resolveSafeChild,
  revokeSessionToken,
  saveStore,
  signSessionToken,
  timingSafeStringMatch,
  UPLOADS_DIR,
  UserRecord,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';

dotenv.config();
ensureDirectories();

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSCODE_ENV = (process.env.ADMIN_PASSCODE || '').trim();

const AVATAR_PALETTE = ['#1E3A5F', '#524942', '#7C2D12', '#1F4D3E', '#4C1D3D', '#374151', '#78350F'];
const ALLOWED_UPLOAD_MIME: Record<string, { ext: string; format: string; kind: 'image' | 'video' }> = {
  'image/jpeg': { ext: '.jpg', format: 'JPG', kind: 'image' },
  'image/jpg': { ext: '.jpg', format: 'JPG', kind: 'image' },
  'image/png': { ext: '.png', format: 'PNG', kind: 'image' },
  'image/webp': { ext: '.webp', format: 'WEBP', kind: 'image' },
  'video/mp4': { ext: '.mp4', format: 'MP4', kind: 'video' },
  'video/webm': { ext: '.webm', format: 'WEBM', kind: 'video' },
};

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (no X-Frame-Options because preview runs inside AI Studio iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple sliding-window rate limiter per IP hash
const rateBuckets = new Map<string, number[]>();
function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(bucketKey) || []).filter((t) => now - t < windowMs);
  if (prev.length >= maxRequests) return false;
  prev.push(now);
  rateBuckets.set(bucketKey, prev);
  if (rateBuckets.size > 5000) {
    const first = rateBuckets.keys().next().value;
    if (first) rateBuckets.delete(first);
  }
  return true;
}

interface AuthedRequest extends Request {
  user?: UserRecord;
  tokenJti?: string;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) {
      const store = loadStore();
      const user = store.users.find((u) => u.id === payload.userId);
      if (user && user.status === 'active') {
        req.user = user;
        req.tokenJti = payload.jti;
      }
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Please sign in to access the admin console.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

app.use('/api', attachUser);

// Safely serve uploaded media files from confined uploads directory
app.get('/uploads/:filename', (req, res) => {
  const filePath = resolveSafeChild(UPLOADS_DIR, req.params.filename);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDirectories();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const meta = ALLOWED_UPLOAD_MIME[file.mimetype.toLowerCase()];
    const ext = meta ? meta.ext : '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_UPLOAD_MIME[file.mimetype.toLowerCase()]) {
      cb(new Error('Unsupported file format. Please upload JPG, PNG, WEBP, MP4, or WEBM.'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function getSafeMediaResponse(m: MediaRecord, creator?: UserRecord) {
  return {
    id: m.id,
    creatorId: m.creatorId,
    creatorUsername: creator?.username || 'unknown',
    creatorDisplayName: creator?.displayName || 'Unknown Creator',
    creatorAvatarColor: creator?.avatarColor || '#374151',
    creatorFollowersCount: creator?.followersCount || 0,
    title: m.title,
    description: m.description,
    type: m.type,
    category: m.category,
    tags: m.tags,
    resolution: m.resolution,
    aspectRatio: m.aspectRatio,
    format: m.format,
    mimeType: m.mimeType,
    fileSizeBytes: m.fileSizeBytes,
    durationSec: m.durationSec,
    previewUrl: m.previewUrl,
    status: m.status,
    views: m.views,
    downloads: m.downloads,
    isTrending: Boolean(m.isTrending),
    isDemo: Boolean(m.isDemo),
    createdAt: m.createdAt,
  };
}

// ---------- Public Configuration ----------
app.get('/api/config', (_req, res) => {
  res.json({
    categories: CATEGORIES,
    resolutions: RESOLUTIONS,
    maxUploadMb: 50,
  });
});

// ---------- Authentication ----------
app.post('/api/auth/register', (req, res) => {
  const ipHash = hashIp(req.ip || '');
  if (!checkRateLimit(`reg:${ipHash}`, 15, 60 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many signup attempts. Please try again later.' });
    return;
  }

  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const username = sanitizeText(req.body?.username, 32).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const displayName = sanitizeText(req.body?.displayName, 60) || username;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const bio = sanitizeText(req.body?.bio, 260);
  const location = sanitizeText(req.body?.location, 80);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!username || username.length < 3) {
    res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, dot, underscore).' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const store = loadStore();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (store.users.some((u) => u.username.toLowerCase() === username)) {
    res.status(409).json({ error: 'This username is already taken.' });
    return;
  }

  const newUser: UserRecord = {
    id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    username,
    displayName,
    email,
    passwordHash: hashPassword(password),
    role: 'creator',
    status: 'active',
    bio,
    location,
    avatarColor: AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)],
    followersCount: 0,
    followingIds: [],
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  saveStore(store);

  const token = signSessionToken(newUser.id, newUser.role);
  res.status(201).json({
    token,
    user: {
      ...publicUser(newUser),
      email: newUser.email,
      followingIds: newUser.followingIds,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const ipHash = hashIp(req.ip || '');
  if (!checkRateLimit(`login:${ipHash}`, 25, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
    return;
  }

  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const store = loadStore();
  const user = store.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    return;
  }

  const token = signSessionToken(user.id, user.role);
  res.json({
    token,
    user: {
      ...publicUser(user),
      email: user.email,
      followingIds: user.followingIds,
    },
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  if (req.tokenJti) revokeSessionToken(req.tokenJti);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  res.json({
    user: {
      ...publicUser(user),
      email: user.email,
      followingIds: user.followingIds,
    },
  });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const store = loadStore();
  const user = store.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (typeof req.body?.displayName === 'string') {
    const val = sanitizeText(req.body.displayName, 60);
    if (val.length >= 2) user.displayName = val;
  }
  if (typeof req.body?.bio === 'string') {
    user.bio = sanitizeText(req.body.bio, 260);
  }
  if (typeof req.body?.location === 'string') {
    user.location = sanitizeText(req.body.location, 80);
  }
  if (typeof req.body?.avatarColor === 'string' && AVATAR_PALETTE.includes(req.body.avatarColor)) {
    user.avatarColor = req.body.avatarColor;
  }

  saveStore(store);
  res.json({
    user: {
      ...publicUser(user),
      email: user.email,
      followingIds: user.followingIds,
    },
  });
});

app.get('/api/auth/admin-status', (_req, res) => {
  const store = loadStore();
  const envConfigured = Boolean(ADMIN_PASSCODE_ENV);
  const claimed = Boolean(store.settings.adminPasscodeHash);
  res.json({
    envConfigured,
    claimed,
    needsSetup: !envConfigured && !claimed,
  });
});

app.post('/api/auth/claim-admin', requireAuth, (req: AuthedRequest, res) => {
  const store = loadStore();
  if (ADMIN_PASSCODE_ENV) {
    res.status(409).json({ error: 'Admin passcode is managed via server environment variable. Use unlock instead.' });
    return;
  }
  if (store.settings.adminPasscodeHash) {
    res.status(409).json({ error: 'Admin access has already been claimed. Please enter the admin passcode to unlock.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 8) {
    res.status(400).json({ error: 'Please choose an admin passcode of at least 8 characters.' });
    return;
  }

  const user = store.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  store.settings.adminPasscodeHash = hashPassword(passcode);
  store.settings.adminClaimedByUserId = user.id;
  store.settings.adminClaimedAt = new Date().toISOString();
  user.role = 'admin';
  saveStore(store);

  const token = signSessionToken(user.id, user.role);
  res.json({
    token,
    user: {
      ...publicUser(user),
      email: user.email,
      followingIds: user.followingIds,
    },
  });
});

app.post('/api/auth/admin-unlock', requireAuth, (req: AuthedRequest, res) => {
  const ipHash = hashIp(req.ip || '');
  if (!checkRateLimit(`admin:${ipHash}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many passcode attempts. Try again later.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode) {
    res.status(400).json({ error: 'Admin passcode is required.' });
    return;
  }

  const store = loadStore();
  let valid = false;
  if (ADMIN_PASSCODE_ENV) {
    valid = timingSafeStringMatch(passcode, ADMIN_PASSCODE_ENV);
  } else if (store.settings.adminPasscodeHash) {
    valid = verifyPassword(passcode, store.settings.adminPasscodeHash);
  } else {
    res.status(400).json({ error: 'No admin passcode configured yet. Complete first-run admin setup first.' });
    return;
  }

  if (!valid) {
    res.status(403).json({ error: 'Incorrect admin passcode.' });
    return;
  }

  const user = store.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  user.role = 'admin';
  saveStore(store);
  const token = signSessionToken(user.id, user.role);
  res.json({
    token,
    user: {
      ...publicUser(user),
      email: user.email,
      followingIds: user.followingIds,
    },
  });
});

// ---------- Marketplace Search & Discovery ----------
app.get('/api/media', (req, res) => {
  const store = loadStore();
  const q = sanitizeText(req.query.q, 120).toLowerCase();
  const type = sanitizeText(req.query.type, 20).toLowerCase();
  const category = sanitizeText(req.query.category, 60).toLowerCase();
  const resolution = sanitizeText(req.query.resolution, 40).toLowerCase();
  const sort = sanitizeText(req.query.sort, 20).toLowerCase() || 'trending';
  const collectionId = sanitizeText(req.query.collectionId, 60);
  const creatorId = sanitizeText(req.query.creatorId, 60);

  const userMap = new Map(store.users.map((u) => [u.id, u]));
  let items = store.media.filter((m) => m.status === 'approved');

  if (collectionId) {
    const col = store.collections.find((c) => c.id === collectionId);
    if (col) {
      const idSet = new Set(col.mediaIds);
      items = items.filter((m) => idSet.has(m.id));
    } else {
      items = [];
    }
  }

  if (creatorId) {
    items = items.filter((m) => m.creatorId === creatorId);
  }

  if (type && type !== 'all') {
    items = items.filter((m) => m.type === type);
  }

  if (category && category !== 'all') {
    items = items.filter((m) => m.category.toLowerCase() === category);
  }

  if (resolution && resolution !== 'all') {
    items = items.filter((m) => m.resolution.toLowerCase().includes(resolution));
  }

  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    items = items.filter((m) => {
      const creator = userMap.get(m.creatorId);
      const haystack = [
        m.title,
        m.description,
        m.category,
        m.type,
        m.format,
        m.resolution,
        ...m.tags,
        creator?.username || '',
        creator?.displayName || '',
      ]
        .join(' ')
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }

  if (sort === 'latest') {
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sort === 'downloads') {
    items.sort((a, b) => b.downloads - a.downloads);
  } else {
    items.sort((a, b) => {
      const scoreA = (a.isTrending ? 5000 : 0) + a.downloads * 2 + a.views * 0.2;
      const scoreB = (b.isTrending ? 5000 : 0) + b.downloads * 2 + b.views * 0.2;
      return scoreB - scoreA;
    });
  }

  res.json({
    items: items.map((m) => getSafeMediaResponse(m, userMap.get(m.creatorId))),
    total: items.length,
  });
});

app.get('/api/media/:id', (req, res) => {
  const store = loadStore();
  const item = store.media.find((m) => m.id === req.params.id && m.status !== 'removed');
  if (!item) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }
  item.views += 1;
  saveStore(store);
  const creator = store.users.find((u) => u.id === item.creatorId);
  res.json({ item: getSafeMediaResponse(item, creator) });
});

// Direct free download endpoint (no payment or ad gate)
app.get('/api/media/:id/download', (req, res) => {
  const ipHash = hashIp(req.ip || '');
  if (!checkRateLimit(`dl:${ipHash}`, 60, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many downloads in a short period. Please try again shortly.' });
    return;
  }

  const store = loadStore();
  const item = store.media.find((m) => m.id === req.params.id && m.status === 'approved');
  if (!item) {
    res.status(404).json({ error: 'Media file not found.' });
    return;
  }

  const baseDir = item.storageKind === 'builtin' ? BUILTIN_IMAGES_DIR : UPLOADS_DIR;
  const resolvedPath = resolveSafeChild(baseDir, item.fileName);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'File is missing from storage.' });
    return;
  }

  item.downloads += 1;
  saveStore(store);

  const safeDownloadBase = item.title.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-') || 'mediashare-asset';
  const ext = path.extname(item.fileName) || '.jpg';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(resolvedPath, `${safeDownloadBase}${ext}`);
});

app.post(
  '/api/media',
  requireAuth,
  (req: AuthedRequest, res: Response, next: NextFunction) => {
    uploadMiddleware.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  (req: AuthedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a photo, PNG, wallpaper, or short video file to upload.' });
      return;
    }

    const mimeMeta = ALLOWED_UPLOAD_MIME[req.file.mimetype.toLowerCase()];
    if (!mimeMeta) {
      fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: 'Unsupported media format.' });
      return;
    }

    const title = sanitizeText(req.body?.title, 90);
    const description = sanitizeText(req.body?.description, 600);
    const category = sanitizeText(req.body?.category, 50);
    const rawType = sanitizeText(req.body?.type, 20).toLowerCase() as MediaType;
    const resolution = sanitizeText(req.body?.resolution, 40) || (mimeMeta.format === 'PNG' ? 'Transparent PNG' : '4K (3840p)');
    const aspectRatio = sanitizeText(req.body?.aspectRatio, 12) || (mimeMeta.kind === 'video' ? '16:9' : '4:3');
    const rawTags = sanitizeText(req.body?.tags, 300);

    if (!title || title.length < 3) {
      fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: 'Please provide a descriptive title (at least 3 characters).' });
      return;
    }

    const validTypes: MediaType[] = ['photo', 'wallpaper', 'png', 'video'];
    let resolvedType: MediaType = validTypes.includes(rawType) ? rawType : mimeMeta.kind === 'video' ? 'video' : mimeMeta.format === 'PNG' ? 'png' : 'photo';
    if (mimeMeta.kind === 'video') resolvedType = 'video';

    const validCategory = CATEGORIES.includes(category) ? category : CATEGORIES[0];
    const tags = Array.from(
      new Set(
        rawTags
          .split(',')
          .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, ''))
          .filter((t) => t.length >= 2)
      )
    ).slice(0, 15);

    const store = loadStore();
    const newItem: MediaRecord = {
      id: `med_${crypto.randomUUID().slice(0, 12)}`,
      creatorId: req.user!.id,
      title,
      description: description || `${title} uploaded by ${req.user!.displayName}.`,
      type: resolvedType,
      category: validCategory,
      tags,
      resolution,
      aspectRatio: ['16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspectRatio) ? aspectRatio : '4:3',
      mimeType: req.file.mimetype.toLowerCase(),
      format: mimeMeta.format,
      fileSizeBytes: req.file.size,
      durationSec: mimeMeta.kind === 'video' ? 15 : undefined,
      storageKind: 'upload',
      fileName: req.file.filename,
      previewUrl: `/uploads/${req.file.filename}`,
      status: store.settings.moderationRequired && req.user!.role !== 'admin' ? 'pending' : 'approved',
      views: 0,
      downloads: 0,
      isTrending: false,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    store.media.unshift(newItem);
    saveStore(store);

    res.status(201).json({
      item: getSafeMediaResponse(newItem, req.user),
      moderationPending: newItem.status === 'pending',
    });
  }
);

app.delete('/api/media/:id', requireAuth, (req: AuthedRequest, res) => {
  const store = loadStore();
  const item = store.media.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }
  if (item.creatorId !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to delete this media.' });
    return;
  }

  item.status = 'removed';
  if (item.storageKind === 'upload') {
    const filePath = resolveSafeChild(UPLOADS_DIR, item.fileName);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/collections', (_req, res) => {
  const store = loadStore();
  const mediaMap = new Map(store.media.filter((m) => m.status === 'approved').map((m) => [m.id, m]));
  const collections = store.collections.map((c) => {
    const members = c.mediaIds.map((id) => mediaMap.get(id)).filter((m): m is MediaRecord => Boolean(m));
    const cover = mediaMap.get(c.coverMediaId) || members[0];
    return {
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      description: c.description,
      category: c.category,
      count: members.length,
      coverUrl: cover?.previewUrl || '',
      previewUrls: members.slice(0, 3).map((m) => m.previewUrl),
    };
  });
  res.json({ collections });
});

app.get('/api/creators', (_req, res) => {
  const store = loadStore();
  const creators = store.users
    .filter((u) => u.status === 'active')
    .map((u) => {
      const uploads = store.media.filter((m) => m.creatorId === u.id && m.status === 'approved');
      const totalDownloads = uploads.reduce((acc, m) => acc + m.downloads, 0);
      return {
        ...publicUser(u),
        uploadsCount: uploads.length,
        totalDownloads,
        sampleThumbnails: uploads.slice(0, 3).map((m) => m.previewUrl),
      };
    })
    .sort((a, b) => b.totalDownloads + b.followersCount - (a.totalDownloads + a.followersCount));

  res.json({ creators });
});

app.get('/api/creators/:id', (req: AuthedRequest, res) => {
  const store = loadStore();
  const creator = store.users.find((u) => (u.id === req.params.id || u.username === req.params.id) && u.status === 'active');
  if (!creator) {
    res.status(404).json({ error: 'Creator not found.' });
    return;
  }
  const uploads = store.media
    .filter((m) => m.creatorId === creator.id && m.status === 'approved')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const totalDownloads = uploads.reduce((acc, m) => acc + m.downloads, 0);
  const isSelf = req.user?.id === creator.id;
  const isFollowing = Boolean(req.user?.followingIds.includes(creator.id));

  res.json({
    creator: {
      ...publicUser(creator),
      uploadsCount: uploads.length,
      totalDownloads,
      isFollowing,
      isSelf,
    },
    media: uploads.map((m) => getSafeMediaResponse(m, creator)),
  });
});

app.post('/api/creators/:id/follow', requireAuth, (req: AuthedRequest, res) => {
  const store = loadStore();
  const target = store.users.find((u) => u.id === req.params.id && u.status === 'active');
  const actor = store.users.find((u) => u.id === req.user!.id);
  if (!target || !actor) {
    res.status(404).json({ error: 'Creator not found.' });
    return;
  }
  if (target.id === actor.id) {
    res.status(400).json({ error: 'You cannot follow your own profile.' });
    return;
  }

  const idx = actor.followingIds.indexOf(target.id);
  let following = false;
  if (idx >= 0) {
    actor.followingIds.splice(idx, 1);
    target.followersCount = Math.max(0, target.followersCount - 1);
  } else {
    actor.followingIds.push(target.id);
    target.followersCount += 1;
    following = true;
  }

  saveStore(store);
  res.json({ following, followersCount: target.followersCount });
});

// ---------- Creator Dashboard ----------
app.get('/api/creator/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const store = loadStore();
  const userId = req.user!.id;
  const uploads = store.media
    .filter((m) => m.creatorId === userId && m.status !== 'removed')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalDownloads = uploads.reduce((acc, m) => acc + m.downloads, 0);
  const totalViews = uploads.reduce((acc, m) => acc + m.views, 0);

  res.json({
    stats: {
      totalUploads: uploads.length,
      totalDownloads,
      totalViews,
      followersCount: req.user!.followersCount,
    },
    media: uploads.map((m) => getSafeMediaResponse(m, req.user)),
  });
});

// ---------- Copyright Complaints ----------
app.post('/api/complaints', (req, res) => {
  const ipHash = hashIp(req.ip || '');
  if (!checkRateLimit(`cmp:${ipHash}`, 10, 60 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many complaint submissions. Please try again later.' });
    return;
  }

  const mediaId = sanitizeText(req.body?.mediaId, 64);
  const reporterEmail = sanitizeText(req.body?.reporterEmail, 120).toLowerCase();
  const reporterName = sanitizeText(req.body?.reporterName, 80);
  const reason = sanitizeText(req.body?.reason, 160);
  const evidence = sanitizeText(req.body?.evidence, 600);

  if (!reporterEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) {
    res.status(400).json({ error: 'Please provide a valid contact email.' });
    return;
  }
  if (!reason || reason.length < 5) {
    res.status(400).json({ error: 'Please describe the copyright concern.' });
    return;
  }

  const store = loadStore();
  const item = store.media.find((m) => m.id === mediaId);
  if (!item) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }

  const complaint = {
    id: `cmp_${crypto.randomUUID().slice(0, 12)}`,
    mediaId: item.id,
    mediaTitle: item.title,
    reporterEmail,
    reporterName: reporterName || 'Rights Holder',
    reason,
    evidence,
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };

  store.complaints.unshift(complaint);
  saveStore(store);

  res.status(201).json({ complaint });
});

// ---------- Admin Panel API ----------
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const store = loadStore();
  const activeMedia = store.media.filter((m) => m.status !== 'removed');

  res.json({
    stats: {
      totalUsers: store.users.length,
      activeCreators: store.users.filter((u) => u.status === 'active').length,
      totalMedia: activeMedia.length,
      pendingMedia: activeMedia.filter((m) => m.status === 'pending').length,
      totalDownloads: activeMedia.reduce((acc, m) => acc + m.downloads, 0),
      totalViews: activeMedia.reduce((acc, m) => acc + m.views, 0),
      openComplaints: store.complaints.filter((c) => c.status === 'open').length,
    },
    settings: {
      moderationRequired: store.settings.moderationRequired,
    },
  });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const store = loadStore();
  if (typeof req.body?.moderationRequired === 'boolean') {
    store.settings.moderationRequired = req.body.moderationRequired;
  }
  saveStore(store);
  res.json({ moderationRequired: store.settings.moderationRequired });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const store = loadStore();
  const users = store.users.map((u) => ({
    ...publicUser(u),
    email: u.email,
    uploadsCount: store.media.filter((m) => m.creatorId === u.id && m.status !== 'removed').length,
  }));
  res.json({ users });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (req.body?.status === 'active' || req.body?.status === 'suspended') {
    user.status = req.body.status;
  }
  if (req.body?.role === 'creator' || req.body?.role === 'admin') {
    user.role = req.body.role;
  }
  saveStore(store);
  res.json({ user: publicUser(user) });
});

app.get('/api/admin/media', requireAdmin, (_req, res) => {
  const store = loadStore();
  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const items = store.media
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((m) => getSafeMediaResponse(m, userMap.get(m.creatorId)));
  res.json({ items });
});

app.patch('/api/admin/media/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const item = store.media.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }
  const nextStatus = req.body?.status;
  if (nextStatus === 'approved' || nextStatus === 'pending' || nextStatus === 'removed') {
    item.status = nextStatus;
  }
  if (typeof req.body?.isTrending === 'boolean') {
    item.isTrending = req.body.isTrending;
  }
  saveStore(store);
  res.json({ item: getSafeMediaResponse(item, store.users.find((u) => u.id === item.creatorId)) });
});

app.get('/api/admin/complaints', requireAdmin, (_req, res) => {
  const store = loadStore();
  res.json({ complaints: store.complaints });
});

app.patch('/api/admin/complaints/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const complaint = store.complaints.find((c) => c.id === req.params.id);
  if (!complaint) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  const status = req.body?.status;
  if (status !== 'upheld' && status !== 'dismissed' && status !== 'open') {
    res.status(400).json({ error: 'Invalid complaint status.' });
    return;
  }
  complaint.status = status;
  complaint.adminNote = sanitizeText(req.body?.adminNote, 300);
  if (status !== 'open') complaint.resolvedAt = new Date().toISOString();

  if (status === 'upheld') {
    const mediaItem = store.media.find((m) => m.id === complaint.mediaId);
    if (mediaItem) mediaItem.status = 'removed';
  }
  saveStore(store);
  res.json({ complaint });
});

// Global error fallback for /api
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediaShare running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediaShare server:', err);
  process.exit(1);
});
