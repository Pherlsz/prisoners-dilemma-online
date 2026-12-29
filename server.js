import express from 'express';
import compression from 'compression';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore, FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import {
  ROUND_SECONDS,
  MAX_INACTIVE_ROUNDS,
  RECONNECT_GRACE_SECONDS,
  MATCHMAKING_TIMEOUT_MS,
  BOT_ALIASES,
  RESERVED_HANDLES,
  getPayoff,
  shouldMatchEnd,
  getRoundBucket,
  sanitizeHandle,
  isValidHandleFormat,
  pickSilentOpponent,
  computeMetricsProfile,
  createStrategyBot,
  LAB_CAMPAIGN,
  LAB_EXTENDED_10,
  classifyStrategies,
  MIN_PATTERN_MATCHES,
  MIN_PATTERN_ROUNDS,
  MIN_PATTERN_RETAL_OPP,
  isQualifiedRankedPattern,
  computeBayesianRankScore,
  pickLabGuessCandidates
} from './shared/game-engine.js';
import geoip from 'geoip-country';
import { resolveGeoFromTimezone, getContinentForCountry, getTimeBucket } from './shared/geo-tz.js';
import { PATH_TO_LOCALE, GUIDE_PATH_TO_LOCALE, renderLocalizedHtml, renderGuideHtml, renderTermsHtml } from './shared/seo-meta.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCHEMA_VERSION = 2;
const BUILD_VERSION = process.env.K_REVISION || 'local';
const QA_SHARED_SECRET = process.env.QA_SHARED_SECRET || '';
const secureRng = () => crypto.randomInt(2 ** 32) / 2 ** 32;
let isShuttingDown = false;

function safeEqualSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
let firebaseConfig = { projectId: undefined, firestoreDatabaseId: undefined };
if (fs.existsSync(firebaseConfigPath)) {
  try {
    firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
  } catch (err) {
    console.warn('Could not parse firebase-applet-config.json:', err.message);
  }
}

const adminApp =
  getAdminApps().length > 0
    ? getAdminApps()[0]
    : initializeAdminApp({
        projectId: firebaseConfig.projectId || process.env.GOOGLE_CLOUD_PROJECT
      });
const adminAuth = getAdminAuth(adminApp);
const firestoreDatabaseId =
  process.env.FIRESTORE_DATABASE_ID || firebaseConfig.firestoreDatabaseId || '(default)';
const db = getAdminFirestore(adminApp, firestoreDatabaseId);

const app = express();
app.disable('x-powered-by');
if (process.env.K_SERVICE) {
  app.set('trust proxy', 1);
}
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.K_SERVICE) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if ((req.hostname && req.hostname.endsWith('.run.app')) || req.path.startsWith('/api/')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});
app.use(compression());
app.use(express.json({ limit: '64kb' }));

const EXTRA_WS_ORIGINS = new Set(
  String(process.env.ALLOWED_WS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

function isAllowedWsOrigin(origin) {
  if (!origin) return true; // allow non-browser WS clients (tests/health)
  try {
    const host = new URL(origin).hostname.toLowerCase();
    if (host === 'prisonersdilemma.cloud.run') return true;
    if (EXTRA_WS_ORIGINS.has(host)) return true;
    if (!process.env.K_SERVICE && (host === 'localhost' || host === '127.0.0.1')) return true;
    if (
      Boolean(process.env.K_SERVICE) &&
      host.startsWith(`${process.env.K_SERVICE.toLowerCase()}-`) &&
      host.endsWith('.run.app')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 16 * 1024,
  verifyClient: ({ origin }) => isAllowedWsOrigin(origin)
});

/* ============================================================================
   HELPERS & AUTH
   ============================================================================ */
function todayKey() {
  return `daily_${new Date().toISOString().slice(0, 10)}`;
}

function last7DayKeys() {
  const keys = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    keys.push(`daily_${d.toISOString().slice(0, 10)}`);
  }
  return keys;
}

async function verifyBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const decoded = await verifyBearerToken(req.headers.authorization);
  if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
  req.user = decoded;
  next();
}

const ADMIN_UID_SET = new Set(
  String(process.env.ADMIN_UIDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
const ADMIN_EMAIL_SET = new Set(
  String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

const PRIVATE_ANALYTICS_PATH = String(process.env.ADMIN_ANALYTICS_PATH || '').trim().replace(/\/+$/, '');

function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) hits.delete(key);
    }
  }, Math.max(windowMs, 60_000));
  cleanup.unref?.();

  return (req, res, next) => {
    const key = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    next();
  };
}

const telemetryLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const handleCheckLimiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const turingLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const profileWriteLimiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const adminLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

async function requireAdmin(req, res, next) {
  const decoded = await verifyBearerToken(req.headers.authorization);
  if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
  if (ADMIN_UID_SET.size === 0 && ADMIN_EMAIL_SET.size === 0) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const email = String(decoded.email || '').toLowerCase();
  const allowedByUid = ADMIN_UID_SET.has(decoded.uid);
  const allowedByEmail = Boolean(email && decoded.email_verified === true && ADMIN_EMAIL_SET.has(email));
  if (!allowedByUid && !allowedByEmail) return res.status(403).json({ error: 'Forbidden' });
  req.user = decoded;
  next();
}

app.get('/api/admin/access', adminLimiter, requireAdmin, (req, res) => {
  const reqPath = String(req.query.path || '').replace(/\/+$/, '') || '/';
  if (!PRIVATE_ANALYTICS_PATH || reqPath !== PRIVATE_ANALYTICS_PATH) {
    return res.status(404).json({ ok: false });
  }
  res.json({ ok: true });
});

function lastNDayKeys(n = 14) {
  const keys = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    keys.push(`daily_${d.toISOString().slice(0, 10)}`);
  }
  return keys;
}

function safeSend(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore send failures on closing sockets
    }
  }
}

/* ============================================================================
   CACHE: RANKED PATTERNS (for silent 5s fallback) & TURING REVEALS
   ============================================================================ */
let rankedPatternCache = { list: [], fetchedAt: 0 };
const pendingTuringReveals = new Map();

async function getRankedPatternPool() {
  const now = Date.now();
  if (now - rankedPatternCache.fetchedAt < 60_000 && rankedPatternCache.list.length > 0) {
    return rankedPatternCache.list;
  }
  try {
    const snap = await db.collection('ghosts').limit(60).get();
    rankedPatternCache = {
      list: snap.docs.map((d) => d.data()).filter(isQualifiedRankedPattern),
      fetchedAt: now
    };
  } catch (err) {
    console.warn('Pattern pool fetch skipped:', err.message);
  }
  return rankedPatternCache.list;
}

const activeReconnectTokens = new Map();
const recentMatchEnds = new Map();
const labSessions = new Map();
const pendingLabGuesses = new Map();

setInterval(() => {
  const now = Date.now();
  const revealCutoff = now - 30 * 60_000;
  for (const [id, data] of pendingTuringReveals.entries()) {
    if (data.createdAt < revealCutoff) pendingTuringReveals.delete(id);
  }
  for (const [tok, info] of activeReconnectTokens.entries()) {
    if (info.expiresAt < now) activeReconnectTokens.delete(tok);
  }
  for (const [key, info] of recentMatchEnds.entries()) {
    if (info.expiresAt < now) recentMatchEnds.delete(key);
  }
  for (const [sid, sess] of labSessions.entries()) {
    if (sess.updatedAt < revealCutoff) labSessions.delete(sid);
  }
  for (const [mid, g] of pendingLabGuesses.entries()) {
    if (g.createdAt < revealCutoff) pendingLabGuesses.delete(mid);
  }
}, 5 * 60_000).unref();

/* ============================================================================
   SINGLE-QUEUE MATCHMAKING & AUTHORITATIVE 1v1 PRISONER'S DILEMMA ROOM
   ============================================================================ */
const clients = new Map();
const queue = [];
const matches = new Map();

function shuffleArray(arr, rng = secureRng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function removeFromQueue(clientId) {
  const idx = queue.indexOf(clientId);
  if (idx !== -1) queue.splice(idx, 1);
  const client = clients.get(clientId);
  if (client && client.mmTimer) {
    clearTimeout(client.mmTimer);
    client.mmTimer = null;
  }
}

const VALID_DEVICES = new Set(['mobile', 'tablet', 'desktop']);
const VALID_OS = new Set(['iOS', 'Android', 'Windows', 'macOS', 'Linux', 'Other']);
const VALID_BROWSERS = new Set(['Edge', 'Chrome', 'Safari', 'Firefox', 'Other']);
const VALID_INPUTS = new Set(['touch', 'mouse']);

function extractClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  let raw = '';
  if (typeof xff === 'string' && xff.trim()) {
    raw = xff.split(',')[0].trim();
  } else if (typeof req?.socket?.remoteAddress === 'string') {
    raw = req.socket.remoteAddress.trim();
  }
  if (!raw) return null;
  if (raw.startsWith('::ffff:')) raw = raw.slice(7);
  return raw;
}

function resolveRequestCountry(req) {
  const proxyCandidates = [
    req?.headers?.['cf-ipcountry'],
    req?.headers?.['x-appengine-country'],
    req?.headers?.['x-client-geo-country']
  ];
  for (const cand of proxyCandidates) {
    if (typeof cand === 'string') {
      const cc = cand.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'ZZ' && cc !== 'T1') {
        return { country: cc, continent: getContinentForCountry(cc) };
      }
    }
  }
  // Volatile RAM lookup only — IP is discarded immediately and never persisted or logged.
  const ip = extractClientIp(req);
  if (!ip) return { country: null, continent: null };
  try {
    const hit = geoip.lookup(ip);
    if (hit && typeof hit.country === 'string' && /^[A-Z]{2}$/.test(hit.country)) {
      return {
        country: hit.country,
        continent: hit.continent || getContinentForCountry(hit.country)
      };
    }
  } catch {
    // ignore malformed/private IP lookup failures
  }
  return { country: null, continent: null };
}

function parseCoarseUserAgent(rawUa) {
  if (typeof rawUa !== 'string' || !rawUa) {
    return { osFamily: 'Other', browserFamily: 'Other' };
  }
  const ua = rawUa;
  let osFamily = 'Other';
  if (/iPhone|iPad|iPod/i.test(ua)) osFamily = 'iOS';
  else if (/Android/i.test(ua)) osFamily = 'Android';
  else if (/Windows/i.test(ua)) osFamily = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) osFamily = 'macOS';
  else if (/Linux/i.test(ua)) osFamily = 'Linux';

  let browserFamily = 'Other';
  if (/Edg\//i.test(ua)) browserFamily = 'Edge';
  else if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) browserFamily = 'Firefox';
  else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) browserFamily = 'Chrome';
  else if (/Safari\//i.test(ua)) browserFamily = 'Safari';

  return { osFamily, browserFamily };
}

function sanitizeMapKey(raw, fallback = 'unknown', allowDot = false) {
  const re = allowDot ? /[^a-z0-9._-]/g : /[^a-z0-9_-]/g;
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(re, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 48);
  if (!cleaned || cleaned.startsWith('__')) return fallback;
  return cleaned;
}

const VALID_LANDING_PATHS = new Set([
  '/', '/pt', '/es', '/fr', '/de', '/ja', '/ko', '/zh',
  '/guide', '/pt/guia', '/es/guia', '/fr/guide', '/de/guide', '/ja/guide', '/ko/guide', '/zh/guide',
  '/terms'
]);

function sanitizeLandingPath(raw) {
  const clean = String(raw || '/').replace(/\/+$/, '').toLowerCase() || '/';
  return VALID_LANDING_PATHS.has(clean) ? clean : 'other';
}

function landingPathToKey(p) {
  const clean = sanitizeLandingPath(p);
  return clean === '/' ? 'root' : clean.replace(/^\//, '').replace(/\//g, '_');
}

function sanitizeClientContext(raw, locale, headerCountry, serverMeta = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const geo = resolveGeoFromTimezone(null, locale, headerCountry, serverMeta.continent || null);

  const osFamily = VALID_OS.has(serverMeta.osFamily) ? serverMeta.osFamily : 'Other';
  const browserFamily = VALID_BROWSERS.has(serverMeta.browserFamily) ? serverMeta.browserFamily : 'Other';

  const hrNum = Number(src.localHour);
  const localHour = src.localHour !== null && src.localHour !== undefined && Number.isInteger(hrNum) && hrNum >= 0 && hrNum <= 23 ? hrNum : null;
  const dowNum = Number(src.dayOfWeek);
  const dayOfWeek = src.dayOfWeek !== null && src.dayOfWeek !== undefined && Number.isInteger(dowNum) && dowNum >= 0 && dowNum <= 6 ? dowNum : null;

  const deviceType = VALID_DEVICES.has(src.deviceType) ? src.deviceType : 'unknown';
  const inputType = VALID_INPUTS.has(src.inputType) ? src.inputType : 'unknown';
  const referrerDomain = src.referrerDomain ? sanitizeMapKey(src.referrerDomain, 'direct', true) : 'direct';
  const landingPath = sanitizeLandingPath(src.landingPath);
  const utmSource = src.utmSource ? sanitizeMapKey(src.utmSource, '', false).slice(0, 32) : '';
  const utmMedium = src.utmMedium ? sanitizeMapKey(src.utmMedium, '', false).slice(0, 32) : '';
  const utmCampaign = src.utmCampaign ? sanitizeMapKey(src.utmCampaign, '', false).slice(0, 32) : '';
  const misNum = Number(src.matchesInSession);
  const matchesInSession = Number.isFinite(misNum) && misNum >= 0 ? Math.min(1000, Math.floor(misNum)) : 0;
  const prevMatchBetrayed = matchesInSession > 0 && Boolean(src.prevMatchBetrayed);

  return {
    country: geo.country,
    region: geo.region,
    osFamily,
    browserFamily,
    deviceType,
    inputType,
    localHour,
    utcHour: new Date().getUTCHours(),
    dayOfWeek,
    timeBucket: getTimeBucket(localHour),
    referrerDomain,
    landingPath,
    utmSource,
    utmMedium,
    utmCampaign,
    matchesInSession,
    prevMatchBetrayed
  };
}

const BASE36_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
function generateGuestToken(len = 12) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += BASE36_ALPHABET[crypto.randomInt(0, BASE36_ALPHABET.length)];
  }
  return out;
}

class MatchRoom {
  constructor({ p1, p2, mode = 'ranked', labSessionId = null, labProgress = null, queueWaitMs = null }) {
    this.matchId = `m_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    this.mode = mode === 'lab' ? 'lab' : 'ranked';
    this.labSessionId = labSessionId;
    this.labProgress = labProgress;
    this.queueWaitMs = typeof queueWaitMs === 'number' && Number.isFinite(queueWaitMs) ? Math.max(0, Math.round(queueWaitMs)) : null;
    this.startedAt = Date.now();
    this.players = [this.createSlot(p1, 0), this.createSlot(p2, 1)];
    this.round = 1;
    this.roundStartedAt = Date.now();
    this.isResolving = false;
    this.lastFeedbackPair = null;
    this.history = [];
    this.ended = false;
    this.roundTimer = null;
    this.botTimers = [null, null];
    this.disconnectTimers = [null, null];
    this.nextRoundTimer = null;
  }

  createSlot(info, index) {
    const isBot = !!info.isBot;
    const isRankedPattern = isBot && !!info.botDef?.isRankedPattern;
    const isControlledQa = !isBot && !!info.isControlledQa;
    const source = isBot
      ? isRankedPattern
        ? 'ranked_pattern'
        : 'internal_bot'
      : isControlledQa
        ? 'controlled_qa'
        : 'external_client';

    return {
      index,
      isBot,
      source,
      botId: isBot && !isRankedPattern ? info.botDef?.id || null : null,
      isControlledQa,
      qaRunId: isControlledQa ? info.qaRunId || null : null,
      clientId: info.clientId || null,
      uid: info.uid || null,
      guestId: info.guestId || null,
      handle: info.handle || '@stranger',
      locale: info.locale || 'en',
      context: info.context || null,
      botDef: info.botDef || null,
      reconnectToken: isBot ? null : `rt_${crypto.randomBytes(16).toString('hex')}`,
      lastRequestId: null,
      score: 0,
      inactiveStreak: 0,
      locked: false,
      intendedMove: null,
      isAutoTimeout: false,
      decisionMs: 0,
      disconnected: false
    };
  }

  getClient(slot) {
    if (slot.isBot || !slot.clientId) return null;
    return clients.get(slot.clientId) || null;
  }

  start() {
    matches.set(this.matchId, this);
    const expiresAt = Date.now() + 30 * 60_000;
    for (let i = 0; i < 2; i++) {
      const slot = this.players[i];
      const opp = this.players[1 - i];
      if (slot.reconnectToken) {
        activeReconnectTokens.set(slot.reconnectToken, {
          matchId: this.matchId,
          slotIndex: i,
          expiresAt
        });
      }
      const client = this.getClient(slot);
      if (client) {
        client.matchId = this.matchId;
        client.slotIndex = i;
        safeSend(client.ws, {
          type: 'match_start',
          matchId: this.matchId,
          mode: this.mode,
          labProgress: this.labProgress,
          reconnectToken: slot.reconnectToken,
          opponentAlias: opp.handle,
          roundSeconds: ROUND_SECONDS,
          maxInactive: MAX_INACTIVE_ROUNDS
        });
      }
    }
    this.startRound();
  }

  buildSnapshot(slotIndex) {
    const slot = this.players[slotIndex];
    const opp = this.players[1 - slotIndex];
    const elapsedSec = (Date.now() - this.roundStartedAt) / 1000;
    const remainingSeconds = this.isResolving ? 0 : Math.max(0, ROUND_SECONDS - elapsedSec);
    return {
      type: 'match_snapshot',
      matchId: this.matchId,
      mode: this.mode,
      labProgress: this.labProgress,
      round: this.round,
      roundSeconds: ROUND_SECONDS,
      remainingSeconds,
      maxInactive: MAX_INACTIVE_ROUNDS,
      playerScore: slot.score,
      opponentScore: opp.score,
      opponentAlias: opp.handle,
      inactiveStreak: slot.inactiveStreak,
      locked: slot.locked,
      selectedMove: slot.locked ? slot.intendedMove : null,
      playerStatus: slot.locked
        ? slot.isAutoTimeout
          ? 'auto'
          : slot.intendedMove === 'C'
            ? 'coop'
            : 'betray'
        : 'turn',
      opponentStatus: this.isResolving
        ? opp.intendedMove === 'C'
          ? 'coop'
          : 'betray'
        : opp.disconnected
          ? 'disconnected'
          : opp.locked
            ? 'ready'
            : 'thinking',
      lastFeedback: this.isResolving && this.lastFeedbackPair ? this.lastFeedbackPair[slotIndex] : null,
      history: this.history.map((h) => ({
        round: h.round,
        you: slotIndex === 0 ? h.p1 : h.p2,
        them: slotIndex === 0 ? h.p2 : h.p1,
        youPts: slotIndex === 0 ? h.p1Pts : h.p2Pts,
        themPts: slotIndex === 0 ? h.p2Pts : h.p1Pts,
        youDecisionMs: slotIndex === 0 ? h.p1DecisionMs : h.p2DecisionMs,
        youAutoTimeout: (slotIndex === 0 ? h.p1DecisionKind : h.p2DecisionKind) === 'auto_timeout',
        themAutoTimeout: (slotIndex === 0 ? h.p2DecisionKind : h.p1DecisionKind) === 'auto_timeout'
      }))
    };
  }

  startRound() {
    if (this.ended) return;
    this.isResolving = false;
    this.lastFeedbackPair = null;
    this.roundStartedAt = Date.now();
    for (const s of this.players) {
      s.locked = false;
      s.intendedMove = null;
      s.isAutoTimeout = false;
      s.decisionMs = 0;
      s.lastRequestId = null;
    }

    for (let i = 0; i < 2; i++) {
      const client = this.getClient(this.players[i]);
      if (client) {
        safeSend(client.ws, {
          type: 'round_start',
          matchId: this.matchId,
          round: this.round,
          roundSeconds: ROUND_SECONDS
        });
      }
    }

    // Schedule bot / ranked-pattern move using strictly already-resolved history
    for (let i = 0; i < 2; i++) {
      const s = this.players[i];
      if (!s.isBot) continue;

      const delayMs = s.botDef.isRankedPattern
        ? 850 + crypto.randomInt(0, 1900)
        : 650 + crypto.randomInt(0, 1200);

      if (this.botTimers[i]) clearTimeout(this.botTimers[i]);
      this.botTimers[i] = setTimeout(() => {
        this.botTimers[i] = null;
        if (this.ended || s.locked) return;
        const botHist = this.history.map((h) => ({
          player: i === 0 ? h.p2 : h.p1,
          opponent: i === 0 ? h.p1 : h.p2,
          playerPoints: i === 0 ? h.p2Pts : h.p1Pts,
          oppPoints: i === 0 ? h.p1Pts : h.p2Pts
        }));
        const choice = s.botDef.decide(botHist);
        this.submitMove(i, choice, false);
      }, delayMs);
    }

    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.roundTimer = setTimeout(() => {
      this.handleRoundTimeout();
    }, ROUND_SECONDS * 1000 + 200);
  }

  submitMove(slotIndex, move, isAutoTimeout = false, meta = {}) {
    if (this.ended || this.isResolving) return false;
    const s = this.players[slotIndex];
    if (!s) return false;

    // Strictly reject invalid moves — never silently coerce to 'C'
    if (move !== 'C' && move !== 'B') {
      const selfClient = this.getClient(s);
      if (selfClient) safeSend(selfClient.ws, { type: 'move_rejected', reason: 'invalid_choice' });
      return false;
    }

    // Reject stale round mismatch
    if (typeof meta.round === 'number' && meta.round !== this.round) {
      const selfClient = this.getClient(s);
      if (selfClient) safeSend(selfClient.ws, { type: 'move_rejected', reason: 'stale_round', round: this.round });
      return false;
    }

    // Idempotent ack for duplicate requestId
    if (s.locked) {
      if (meta.requestId && s.lastRequestId && meta.requestId === s.lastRequestId) {
        const selfClient = this.getClient(s);
        if (selfClient) {
          safeSend(selfClient.ws, {
            type: 'move_locked',
            matchId: this.matchId,
            byYou: true,
            move: s.intendedMove,
            isAutoTimeout: s.isAutoTimeout,
            requestId: meta.requestId
          });
        }
        return true;
      }
      return false;
    }

    s.locked = true;
    s.intendedMove = move;
    s.isAutoTimeout = isAutoTimeout;
    s.lastRequestId = meta.requestId || null;
    s.decisionMs = Math.max(50, Math.min(ROUND_SECONDS * 1000, Date.now() - this.roundStartedAt));

    if (!isAutoTimeout && !s.isBot) s.inactiveStreak = 0;

    const selfClient = this.getClient(s);
    if (selfClient && !isAutoTimeout) {
      safeSend(selfClient.ws, {
        type: 'move_locked',
        matchId: this.matchId,
        byYou: true,
        move,
        isAutoTimeout: false,
        requestId: meta.requestId || undefined
      });
    }
    const oppClient = this.getClient(this.players[1 - slotIndex]);
    if (oppClient) {
      safeSend(oppClient.ws, {
        type: 'move_locked',
        matchId: this.matchId,
        byYou: false
      });
    }

    if (this.players[0].locked && this.players[1].locked) {
      if (this.roundTimer) {
        clearTimeout(this.roundTimer);
        this.roundTimer = null;
      }
      this.resolveRound();
    }
    return true;
  }

  handleRoundTimeout() {
    if (this.ended || this.isResolving) return;
    let woLoserIndex = -1;

    for (let i = 0; i < 2; i++) {
      const s = this.players[i];
      if (!s.locked && !s.isBot) {
        s.inactiveStreak += 1;
        if (s.inactiveStreak >= MAX_INACTIVE_ROUNDS) {
          woLoserIndex = i;
        }
      }
    }

    if (woLoserIndex !== -1) {
      this.finishMatch('wo_inactivity', woLoserIndex);
      return;
    }

    for (let i = 0; i < 2; i++) {
      const s = this.players[i];
      if (!s.locked && !s.isBot) {
        const client = this.getClient(s);
        if (client) {
          safeSend(client.ws, {
            type: 'inactivity_warning',
            matchId: this.matchId,
            streak: s.inactiveStreak,
            max: MAX_INACTIVE_ROUNDS
          });
        }
        this.submitMove(i, 'C', true);
      }
    }
  }

  resolveRound() {
    if (this.ended || this.isResolving) return;
    this.isResolving = true;
    const p1 = this.players[0];
    const p2 = this.players[1];
    const c1 = p1.intendedMove || 'C';
    const c2 = p2.intendedMove || 'C';
    const k1 = p1.isAutoTimeout ? 'auto_timeout' : 'manual';
    const k2 = p2.isAutoTimeout ? 'auto_timeout' : 'manual';

    const [p1Pts, p2Pts] = getPayoff(c1, c2);
    p1.score += p1Pts;
    p2.score += p2Pts;

    this.history.push({
      round: this.round,
      p1: c1,
      p2: c2,
      p1Pts,
      p2Pts,
      p1DecisionMs: p1.isBot ? 0 : p1.decisionMs,
      p2DecisionMs: p2.isBot ? 0 : p2.decisionMs,
      p1DecisionKind: k1,
      p2DecisionKind: k2
    });

    this.lastFeedbackPair = [
      { outcomeKey: `${c1}${c2}`, youPts: p1Pts, themPts: p2Pts },
      { outcomeKey: `${c2}${c1}`, youPts: p2Pts, themPts: p1Pts }
    ];

    for (let i = 0; i < 2; i++) {
      const client = this.getClient(this.players[i]);
      if (client) {
        safeSend(client.ws, {
          type: 'round_result',
          matchId: this.matchId,
          round: this.round,
          you: i === 0 ? c1 : c2,
          them: i === 0 ? c2 : c1,
          youPts: i === 0 ? p1Pts : p2Pts,
          themPts: i === 0 ? p2Pts : p1Pts,
          youDecisionMs: i === 0 ? p1.decisionMs : p2.decisionMs,
          youAutoTimeout: (i === 0 ? k1 : k2) === 'auto_timeout',
          themAutoTimeout: (i === 0 ? k2 : k1) === 'auto_timeout',
          playerScore: this.players[i].score,
          opponentScore: this.players[1 - i].score,
          inactiveStreak: this.players[i].inactiveStreak
        });
      }
    }

    if (shouldMatchEnd(this.round, secureRng)) {
      this.nextRoundTimer = setTimeout(() => {
        this.finishMatch('surprise', -1);
      }, 1350);
    } else {
      this.round += 1;
      this.nextRoundTimer = setTimeout(() => {
        this.startRound();
      }, 1350);
    }
  }

  handleDisconnect(slotIndex) {
    if (this.ended) return;
    const s = this.players[slotIndex];
    if (s.isBot) return;
    s.disconnected = true;

    const opp = this.players[1 - slotIndex];
    const isRound1 = this.history.length === 0;
    if (opp.isBot) {
      if (this.roundTimer) {
        clearTimeout(this.roundTimer);
        this.roundTimer = null;
      }
      if (this.nextRoundTimer) {
        clearTimeout(this.nextRoundTimer);
        this.nextRoundTimer = null;
      }
      if (this.disconnectTimers[slotIndex]) clearTimeout(this.disconnectTimers[slotIndex]);
      this.disconnectTimers[slotIndex] = setTimeout(() => {
        if (this.ended) return;
        if (isRound1) {
          this.finishMatch('cancelled_disconnect', slotIndex);
        } else {
          this.finishMatch('wo_disconnect_win', slotIndex);
        }
      }, RECONNECT_GRACE_SECONDS * 1000);
      return;
    }

    if (this.roundTimer) {
      clearTimeout(this.roundTimer);
      this.roundTimer = null;
    }
    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }

    const oppClient = this.getClient(opp);
    if (oppClient) {
      safeSend(oppClient.ws, {
        type: 'opponent_disconnected',
        matchId: this.matchId,
        graceSeconds: RECONNECT_GRACE_SECONDS,
        isRound1
      });
    }

    if (this.disconnectTimers[slotIndex]) clearTimeout(this.disconnectTimers[slotIndex]);
    this.disconnectTimers[slotIndex] = setTimeout(() => {
      if (this.ended) return;
      this.finishMatch(isRound1 ? 'cancelled_disconnect' : 'wo_disconnect_win', slotIndex);
    }, RECONNECT_GRACE_SECONDS * 1000);
  }

  handleReconnect(slotIndex, client) {
    if (this.ended) return false;
    const s = this.players[slotIndex];
    if (!s || s.isBot) return false;

    if (this.disconnectTimers[slotIndex]) {
      clearTimeout(this.disconnectTimers[slotIndex]);
      this.disconnectTimers[slotIndex] = null;
    }
    s.disconnected = false;
    s.clientId = client.id;
    client.matchId = this.matchId;
    client.slotIndex = slotIndex;

    const opp = this.players[1 - slotIndex];
    const oppClient = this.getClient(opp);
    if (oppClient) {
      safeSend(oppClient.ws, { type: 'opponent_reconnected', matchId: this.matchId });
    }

    safeSend(client.ws, this.buildSnapshot(slotIndex));

    // Resume round timer if both human players are connected and round isn't resolving
    const bothConnected = this.players.every((p) => p.isBot || !p.disconnected);
    if (bothConnected && !this.isResolving && !this.roundTimer) {
      const elapsedMs = Date.now() - this.roundStartedAt;
      const leftMs = Math.max(500, ROUND_SECONDS * 1000 + 200 - elapsedMs);
      this.roundTimer = setTimeout(() => {
        this.handleRoundTimeout();
      }, leftMs);
    }
    return true;
  }

  handleForfeit(slotIndex) {
    if (this.ended) return;
    const isRound1 = this.history.length === 0;
    this.finishMatch(isRound1 ? 'cancelled_disconnect' : 'wo_disconnect_win', slotIndex);
  }

  clearTimers() {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    if (this.nextRoundTimer) clearTimeout(this.nextRoundTimer);
    for (let i = 0; i < 2; i++) {
      if (this.botTimers[i]) clearTimeout(this.botTimers[i]);
      if (this.disconnectTimers[i]) clearTimeout(this.disconnectTimers[i]);
    }
  }

  computeSlotMetrics(slotIndex) {
    let coops = 0;
    let betrays = 0;
    let autoTimeouts = 0;
    let r1Coops = 0;
    let r1Total = 0;
    let retaliateCount = 0;
    let retaliateOpp = 0;
    let forgiveCount = 0;
    let forgiveOpp = 0;
    let lateBetrays = 0;
    let lateTotal = 0;
    let coopDecisionMsSum = 0;
    let coopDecisionCount = 0;
    let betrayDecisionMsSum = 0;
    let betrayDecisionCount = 0;

    const markov = { ccC: 0, ccT: 0, cbC: 0, cbT: 0, bcC: 0, bcT: 0, bbC: 0, bbT: 0 };
    let currentBBStreak = 0;
    let maxBBStreak = 0;
    let bbStreakStartRound = null;
    let forgiveLatencySum = 0;
    let forgiveLatencyCount = 0;
    let hadCC = false;
    let probed = false;
    let r1DecisionMs = 0;
    let afterBetrayedMsSum = 0;
    let afterBetrayedMsCount = 0;
    let afterCoopMsSum = 0;
    let afterCoopMsCount = 0;
    let fastCount = 0;
    let slowCount = 0;
    let decisionSamples = 0;

    for (let r = 0; r < this.history.length; r++) {
      const h = this.history[r];
      const move = slotIndex === 0 ? h.p1 : h.p2;
      const oppMove = slotIndex === 0 ? h.p2 : h.p1;
      const decisionKind = (slotIndex === 0 ? h.p1DecisionKind : h.p2DecisionKind) || 'manual';
      const isManual = decisionKind === 'manual';
      const decisionMs = Number(slotIndex === 0 ? h.p1DecisionMs : h.p2DecisionMs) || 0;
      const prev = r > 0 ? this.history[r - 1] : null;
      const prevMe = prev ? (slotIndex === 0 ? prev.p1 : prev.p2) : null;
      const prevOpp = prev ? (slotIndex === 0 ? prev.p2 : prev.p1) : null;

      if (!isManual) {
        autoTimeouts += 1;
      }

      if (move === 'B' && oppMove === 'B') {
        currentBBStreak += 1;
        if (currentBBStreak > maxBBStreak) maxBBStreak = currentBBStreak;
        if (bbStreakStartRound === null) bbStreakStartRound = h.round;
      } else {
        if (bbStreakStartRound !== null && move === 'C' && isManual) {
          forgiveLatencySum += h.round - bbStreakStartRound;
          forgiveLatencyCount += 1;
        }
        currentBBStreak = 0;
        bbStreakStartRound = null;
      }

      // Strictly voluntary manual decisions enter behavioral/strategy metrics
      if (isManual) {
        if (decisionMs > 0) {
          decisionSamples += 1;
          if (decisionMs < 1200) fastCount += 1;
          else if (decisionMs >= 4000) slowCount += 1;
          if (h.round === 1) r1DecisionMs = decisionMs;
          if (prevOpp === 'B') {
            afterBetrayedMsSum += decisionMs;
            afterBetrayedMsCount += 1;
          } else if (prevOpp === 'C') {
            afterCoopMsSum += decisionMs;
            afterCoopMsCount += 1;
          }
        }

        if (move === 'C') {
          coops += 1;
          if (decisionMs > 0) {
            coopDecisionMsSum += decisionMs;
            coopDecisionCount += 1;
          }
        } else {
          betrays += 1;
          if (decisionMs > 0) {
            betrayDecisionMsSum += decisionMs;
            betrayDecisionCount += 1;
          }
        }

        if (prevMe && prevOpp) {
          const key = `${prevMe === 'C' ? 'c' : 'b'}${prevOpp === 'C' ? 'c' : 'b'}`;
          markov[`${key}T`] += 1;
          if (move === 'C') markov[`${key}C`] += 1;
        }

        if (hadCC && move === 'B' && oppMove === 'C' && !probed) {
          probed = true;
        }

        if (h.round === 1) {
          r1Total += 1;
          if (move === 'C') r1Coops += 1;
        }
        if (prevOpp === 'B') {
          retaliateOpp += 1;
          forgiveOpp += 1;
          if (move === 'B') retaliateCount += 1;
          else forgiveCount += 1;
        }
        if (h.round >= 7) {
          lateTotal += 1;
          if (move === 'B') lateBetrays += 1;
        }
      }

      if (move === 'C' && oppMove === 'C') hadCC = true;
    }

    const totalSamples = coopDecisionCount + betrayDecisionCount;
    const avgDecisionMs = totalSamples > 0 ? Math.round((coopDecisionMsSum + betrayDecisionMsSum) / totalSamples) : 0;
    const profile = computeMetricsProfile({
      coops,
      betrays,
      r1Coops,
      r1Total,
      retaliateCount,
      retaliateOpp,
      forgiveCount,
      forgiveOpp,
      lateBetrays,
      lateTotal
    });

    return {
      coops,
      betrays,
      autoTimeouts,
      r1Coops,
      r1Total,
      retaliateCount,
      retaliateOpp,
      forgiveCount,
      forgiveOpp,
      lateBetrays,
      lateTotal,
      coopDecisionMsSum,
      coopDecisionCount,
      betrayDecisionMsSum,
      betrayDecisionCount,
      avgDecisionMs,
      archetype: profile.archetype,
      markov,
      behavioral: {
        maxBBStreak,
        forgiveLatencySum,
        forgiveLatencyCount,
        hadCC,
        probed,
        r1DecisionMs,
        afterBetrayedMsSum,
        afterBetrayedMsCount,
        afterCoopMsSum,
        afterCoopMsCount,
        impulsiveCount: fastCount,
        deliberativeCount: slowCount,
        decisionSamples
      }
    };
  }

  getOpponentRevealInfo(oppSlot) {
    if (!oppSlot.isBot) {
      if (oppSlot.isControlledQa) {
        return { kind: 'controlled_qa', opponentId: null, isHumanLike: null, verifiable: false };
      }
      return { kind: 'external_unverified', opponentId: null, isHumanLike: null, verifiable: false };
    }
    if (oppSlot.botDef?.isRankedPattern) {
      return { kind: 'ranked_pattern', opponentId: 'ranked_pattern', isHumanLike: false, verifiable: true };
    }
    return { kind: 'internal_bot', opponentId: oppSlot.botDef?.id || null, isHumanLike: false, verifiable: true };
  }

  finishMatch(reason, loserSlotIndex) {
    if (this.ended) return;
    this.ended = true;
    this.clearTimers();
    matches.delete(this.matchId);

    const roundsCount = this.history.length;
    const safeRounds = Math.max(1, roundsCount);

    this.players[0].score = this.history.reduce((sum, h) => sum + Number(h.p1Pts || 0), 0);
    this.players[1].score = this.history.reduce((sum, h) => sum + Number(h.p2Pts || 0), 0);

    const reveals = [
      this.getOpponentRevealInfo(this.players[1]),
      this.getOpponentRevealInfo(this.players[0])
    ];

    const isWoEnd = reason === 'wo_inactivity' || reason === 'wo_disconnect_win';
    const isCancelled = reason === 'cancelled_disconnect' || roundsCount === 0;

    // Strategy Lab campaign progression & Classifier V2 assessment (server-side manualEligible mask)
    let labAssessment = null;
    let labGuessOptions = null;
    let labProgressOut = this.labProgress ? { ...this.labProgress } : null;
    if (this.mode === 'lab' && this.labSessionId) {
      const sess = labSessions.get(this.labSessionId);
      if (sess) {
        sess.updatedAt = Date.now();
        if (!isCancelled) {
          const botId = this.players[1].botId || 'unknown';
          labGuessOptions = pickLabGuessCandidates(botId, this.history, secureRng);
          sess.completed.push({
            match: sess.completed.length + 1,
            matchId: this.matchId,
            botId,
            rounds: roundsCount,
            playerScore: this.players[0].score,
            oppScore: this.players[1].score,
            own: this.history.map((h) => h.p1),
            other: this.history.map((h) => h.p2),
            observed: this.history.map((h) => h.p1DecisionKind === 'manual'),
            guessedBotId: null,
            guessCorrect: null
          });
          pendingLabGuesses.set(this.matchId, {
            createdAt: Date.now(),
            labSessionId: this.labSessionId,
            matchNumber: sess.completed.length,
            actualBotId: botId,
            options: labGuessOptions,
            guessed: false,
            guessedBotId: null,
            correct: null
          });
        }
        const completedAll = sess.completed.length >= sess.total;
        labProgressOut = {
          current: Math.min(sess.total, sess.completed.length),
          total: sess.total,
          completed: completedAll
        };
        if (completedAll && sess.completed.length > 0) {
          const assessed = classifyStrategies(
            sess.completed.map((m) => ({ own: m.own, other: m.other, observed: m.observed }))
          );
          labAssessment = {
            ...assessed,
            opponentsFaced: sess.completed.map((m) => ({
              match: m.match,
              botId: m.botId,
              rounds: m.rounds,
              playerScore: m.playerScore,
              oppScore: m.oppScore,
              guessedBotId: m.guessedBotId ?? null,
              guessCorrect: typeof m.guessCorrect === 'boolean' ? m.guessCorrect : null
            }))
          };
          labSessions.delete(this.labSessionId);
        }
      }
    }

    const revealEntry = {
      createdAt: Date.now(),
      persistPromise: null,
      slots: [
        { slotKey: 'slot0', uid: this.players[0].uid, guessed: false, reveal: reveals[0] },
        { slotKey: 'slot1', uid: this.players[1].uid, guessed: false, reveal: reveals[1] }
      ]
    };
    pendingTuringReveals.set(this.matchId, revealEntry);

    for (let i = 0; i < 2; i++) {
      const slot = this.players[i];
      const opp = this.players[1 - i];
      const client = this.getClient(slot);

      let playerReason = reason;
      if (isWoEnd) {
        playerReason = i === loserSlotIndex ? 'wo_inactivity' : 'wo_disconnect_win';
      }

      const metrics = this.computeSlotMetrics(i);
      const isPenaltyLoser = isWoEnd && i === loserSlotIndex;
      const countedRounds = isCancelled ? 0 : roundsCount + (isPenaltyLoser ? 3 : 0);

      const payload = {
        type: 'match_end',
        matchId: this.matchId,
        mode: this.mode,
        labProgress: i === 0 ? labProgressOut : null,
        labAssessment: i === 0 ? labAssessment : null,
        labGuessOptions: i === 0 && this.mode === 'lab' && !isCancelled ? labGuessOptions : null,
        labBotRevealed: null,
        endReason: playerReason,
        roundsCount,
        playerScore: slot.score,
        opponentScore: opp.score,
        playerAvg: Number((slot.score / safeRounds).toFixed(2)),
        opponentAvg: Number((opp.score / safeRounds).toFixed(2)),
        opponentAlias: opp.handle,
        avgDecisionMs: metrics.avgDecisionMs,
        guestSessionDelta:
          !isCancelled && this.mode === 'ranked' && !slot.isControlledQa
            ? { coins: slot.score, rounds: countedRounds, matches: 1 }
            : undefined,
        localStats: metrics,
        history: this.history.map((h) => ({
          round: h.round,
          you: i === 0 ? h.p1 : h.p2,
          them: i === 0 ? h.p2 : h.p1,
          youPts: i === 0 ? h.p1Pts : h.p2Pts,
          themPts: i === 0 ? h.p2Pts : h.p1Pts,
          youAutoTimeout: (i === 0 ? h.p1DecisionKind : h.p2DecisionKind) === 'auto_timeout',
          themAutoTimeout: (i === 0 ? h.p2DecisionKind : h.p1DecisionKind) === 'auto_timeout'
        }))
      };

      if (slot.reconnectToken) {
        recentMatchEnds.set(slot.reconnectToken, {
          payload,
          expiresAt: Date.now() + 15 * 60_000
        });
      }

      if (client) {
        client.matchId = null;
        client.slotIndex = null;
        safeSend(client.ws, payload);
      }
    }

    if (this.mode === 'ranked') {
      const persistPromise = this.persistToFirestore(reason, roundsCount, loserSlotIndex).catch((err) => {
        console.error('Post-match persistence error:', err.message);
      });
      revealEntry.persistPromise = persistPromise;
    } else {
      revealEntry.persistPromise = Promise.resolve();
    }
  }

  async persistToFirestore(reason, roundsCount, loserSlotIndex = -1) {
    const finishedMs = Date.now();
    const nowIso = new Date(finishedMs).toISOString();
    const startedIso = new Date(this.startedAt || finishedMs).toISOString();
    const durationMs = Math.max(0, Math.min(3_600_000, finishedMs - (this.startedAt || finishedMs)));
    const avgRoundMs = roundsCount > 0 ? Math.round(durationMs / roundsCount) : 0;

    const p1 = this.players[0];
    const p2 = this.players[1];
    const m0 = this.computeSlotMetrics(0);
    const m1 = this.computeSlotMetrics(1);

    const isQaMatch = p1.isControlledQa || p2.isControlledQa;
    const qaRunId = p1.qaRunId || p2.qaRunId || null;
    const scoreGap = Math.abs(p1.score - p2.score);
    const socialEfficiencyPct = roundsCount > 0 ? Math.round(((p1.score + p2.score) / (roundsCount * 6)) * 100) : 0;

    const r0 = this.getOpponentRevealInfo(p2);
    const r1 = this.getOpponentRevealInfo(p1);
    const matchDoc = {
      schemaVersion: SCHEMA_VERSION,
      buildVersion: BUILD_VERSION,
      matchId: this.matchId,
      mode: this.mode,
      isQa: isQaMatch,
      qaRunId,
      matrix: 'prisoner',
      noiseActive: false,
      roundsCount,
      endReason: reason,
      startedAt: startedIso,
      finishedAt: nowIso,
      durationMs,
      avgRoundMs,
      queueWaitMs: this.queueWaitMs,
      socialEfficiencyPct,
      scoreGap,
      p1Uid: p1.uid || p1.guestId || (p1.isBot ? 'bot' : 'guest'),
      p2Uid: p2.uid || p2.guestId || (p2.isBot ? 'bot' : 'guest'),
      p1Handle: p1.handle,
      p2Handle: p2.handle,
      p1Score: p1.score,
      p2Score: p2.score,
      p1IsBot: p1.isBot,
      p2IsBot: p2.isBot,
      p1Source: p1.source,
      p2Source: p2.source,
      p1BotId: p1.botId,
      p2BotId: p2.botId,
      p1Archetype: !p1.isBot ? computeMetricsProfile(m0).archetype : null,
      p2Archetype: !p2.isBot ? computeMetricsProfile(m1).archetype : null,
      p1OpponentKind: r0.kind,
      p2OpponentKind: r1.kind,
      p1Context: !p1.isBot ? p1.context || null : null,
      p2Context: !p2.isBot ? p2.context || null : null,
      p1Markov: !p1.isBot ? m0.markov : null,
      p2Markov: !p2.isBot ? m1.markov : null,
      p1Behavioral: !p1.isBot ? m0.behavioral : null,
      p2Behavioral: !p2.isBot ? m1.behavioral : null,
      turingReveals: {
        slot0: {
          uid: p1.uid || null,
          verifiable: r0.verifiable,
          isHumanLike: r0.isHumanLike,
          kind: r0.kind,
          opponentId: r0.opponentId,
          guessed: false
        },
        slot1: {
          uid: p2.uid || null,
          verifiable: r1.verifiable,
          isHumanLike: r1.isHumanLike,
          kind: r1.kind,
          opponentId: r1.opponentId,
          guessed: false
        }
      },
      history: this.history,
      locales: [p1.locale, p2.locale].filter(Boolean)
    };

    const batch = db.batch();
    batch.set(db.collection('matches').doc(this.matchId), matchDoc);

    // Exclude controlled QA matches from public/human analytics aggregates and leaderboard
    const isCancelled = reason === 'cancelled_disconnect' || roundsCount === 0;
    if (isQaMatch) {
      await batch.commit();
      return;
    }

    const inc = (n) => FieldValue.increment(n);
    const analyticsUpdates = {
      matches: inc(1),
      rankedMatches: inc(1),
      totalRounds: inc(roundsCount),
      updatedAt: nowIso
    };

    if (reason === 'surprise') analyticsUpdates.surpriseEnds = inc(1);
    else if (reason === 'wo_inactivity') analyticsUpdates.woInactivity = inc(1);
    else if (reason === 'wo_disconnect_win') analyticsUpdates.woDisconnect = inc(1);
    else if (reason === 'cancelled_disconnect') analyticsUpdates.cancelledDisconnect = inc(1);

    if (!isCancelled) {
      analyticsUpdates.durationMsSum = inc(durationMs);
      analyticsUpdates.durationCount = inc(1);
      analyticsUpdates.socialEfficiencySum = inc(socialEfficiencyPct);
      analyticsUpdates.socialEfficiencyCount = inc(1);
      analyticsUpdates.scoreGapSum = inc(scoreGap);
    }

    let humanCoops = 0;
    let humanBetrays = 0;
    let humanR1Coops = 0;
    let humanR1Total = 0;
    let humanRetalCount = 0;
    let humanRetalOpp = 0;
    let humanForgiveCount = 0;
    let humanForgiveOpp = 0;
    let humanLateBetrays = 0;
    let humanLateTotal = 0;
    let humanCoopMsSum = 0;
    let humanCoopMsCount = 0;
    let humanBetrayMsSum = 0;
    let humanBetrayMsCount = 0;

    const mkSum = { ccC: 0, ccT: 0, cbC: 0, cbT: 0, bcC: 0, bcT: 0, bbC: 0, bbT: 0 };
    let afterBetrayedMsSum = 0;
    let afterBetrayedMsCount = 0;
    let afterCoopMsSum = 0;
    let afterCoopMsCount = 0;
    let r1DecisionMsSum = 0;
    let r1DecisionMsCount = 0;
    let impulsiveCount = 0;
    let deliberativeCount = 0;
    let decisionSamples = 0;
    let maxBBStreakSum = 0;
    let maxBBStreakCount = 0;
    let forgiveLatencySum = 0;
    let forgiveLatencyCount = 0;
    let probeCount = 0;
    let probeOpp = 0;
    let carryoverBetrayedR1Coops = 0;
    let carryoverBetrayedR1Total = 0;
    let carryoverCleanR1Coops = 0;
    let carryoverCleanR1Total = 0;

    const nestedCountry = {};
    const nestedRegion = {};
    const nestedHour = {};
    const nestedDayOfWeek = {};
    const nestedDevice = {};
    const nestedOs = {};
    const nestedBrowser = {};
    const nestedReferrer = {};
    const nestedUtm = {};
    const nestedLocale = {};
    const nestedArchetype = {};

    const addNested = (obj, key, fields) => {
      if (!key) return;
      if (!obj[key]) obj[key] = {};
      for (const [f, v] of Object.entries(fields)) {
        obj[key][f] = (obj[key][f] || 0) + v;
      }
    };

    const wrapNestedInc = (obj) => {
      const out = {};
      for (const [k, fields] of Object.entries(obj)) {
        out[k] = {};
        for (const [f, v] of Object.entries(fields)) {
          out[k][f] = inc(v);
        }
      }
      return out;
    };

    [
      { slot: p1, m: m0 },
      { slot: p2, m: m1 }
    ].forEach(({ slot, m }) => {
      if (slot.isBot || slot.isControlledQa) return;
      humanCoops += m.coops;
      humanBetrays += m.betrays;
      humanR1Coops += m.r1Coops;
      humanR1Total += m.r1Total;
      humanRetalCount += m.retaliateCount;
      humanRetalOpp += m.retaliateOpp;
      humanForgiveCount += m.forgiveCount;
      humanForgiveOpp += m.forgiveOpp;
      humanLateBetrays += m.lateBetrays;
      humanLateTotal += m.lateTotal;
      humanCoopMsSum += m.coopDecisionMsSum;
      humanCoopMsCount += m.coopDecisionCount;
      humanBetrayMsSum += m.betrayDecisionMsSum;
      humanBetrayMsCount += m.betrayDecisionCount;
      const locKey = sanitizeMapKey(slot.locale || 'en', 'en');
      nestedLocale[locKey] = (nestedLocale[locKey] || 0) + 1;
      if (m.archetype && m.archetype !== 'undefined') {
        const archKey = sanitizeMapKey(m.archetype, 'other');
        nestedArchetype[archKey] = (nestedArchetype[archKey] || 0) + 1;
      }

      if (isCancelled) return;

      for (const k of Object.keys(mkSum)) mkSum[k] += m.markov[k];
      afterBetrayedMsSum += m.behavioral.afterBetrayedMsSum;
      afterBetrayedMsCount += m.behavioral.afterBetrayedMsCount;
      afterCoopMsSum += m.behavioral.afterCoopMsSum;
      afterCoopMsCount += m.behavioral.afterCoopMsCount;
      if (m.behavioral.r1DecisionMs > 0) {
        r1DecisionMsSum += m.behavioral.r1DecisionMs;
        r1DecisionMsCount += 1;
      }
      impulsiveCount += m.behavioral.impulsiveCount;
      deliberativeCount += m.behavioral.deliberativeCount;
      decisionSamples += m.behavioral.decisionSamples;
      maxBBStreakSum += m.behavioral.maxBBStreak;
      maxBBStreakCount += 1;
      forgiveLatencySum += m.behavioral.forgiveLatencySum;
      forgiveLatencyCount += m.behavioral.forgiveLatencyCount;
      if (m.behavioral.hadCC) {
        probeOpp += 1;
        if (m.behavioral.probed) probeCount += 1;
      }

      const moves = m.coops + m.betrays;
      const ctx = slot.context;
      if (ctx) {
        if (ctx.matchesInSession > 0 && m.r1Total > 0) {
          if (ctx.prevMatchBetrayed) {
            carryoverBetrayedR1Total += m.r1Total;
            carryoverBetrayedR1Coops += m.r1Coops;
          } else {
            carryoverCleanR1Total += m.r1Total;
            carryoverCleanR1Coops += m.r1Coops;
          }
        }
        if (ctx.country && ctx.country !== 'UN') {
          const cc = sanitizeMapKey(ctx.country, 'UN').toUpperCase();
          addNested(nestedCountry, cc, { matches: 1, coops: m.coops, moves, r1Coops: m.r1Coops, r1Total: m.r1Total });
        }
        if (ctx.region && ctx.region !== 'unknown') {
          const reg = sanitizeMapKey(ctx.region, 'unknown').toUpperCase();
          addNested(nestedRegion, reg, { matches: 1, coops: m.coops, moves, r1Coops: m.r1Coops, r1Total: m.r1Total });
        }
        if (ctx.localHour !== null && ctx.localHour >= 0 && ctx.localHour <= 23) {
          addNested(nestedHour, String(ctx.localHour), { matches: 1, coops: m.coops, moves });
        }
        if (ctx.dayOfWeek !== null && ctx.dayOfWeek >= 0 && ctx.dayOfWeek <= 6) {
          addNested(nestedDayOfWeek, String(ctx.dayOfWeek), { matches: 1, coops: m.coops, moves });
        }
        if (ctx.deviceType && ctx.deviceType !== 'unknown') {
          addNested(nestedDevice, ctx.deviceType, {
            matches: 1,
            coops: m.coops,
            moves,
            impulsive: m.behavioral.impulsiveCount,
            deliberative: m.behavioral.deliberativeCount,
            decisionSamples: m.behavioral.decisionSamples
          });
        }
        if (ctx.osFamily && ctx.osFamily !== 'Other') {
          addNested(nestedOs, sanitizeMapKey(ctx.osFamily, 'other'), { matches: 1, coops: m.coops, moves });
        }
        if (ctx.browserFamily && ctx.browserFamily !== 'Other') {
          addNested(nestedBrowser, sanitizeMapKey(ctx.browserFamily, 'other'), { matches: 1, coops: m.coops, moves });
        }
        if (ctx.referrerDomain) {
          addNested(nestedReferrer, sanitizeMapKey(ctx.referrerDomain, 'direct', true), { matches: 1 });
        }
        if (ctx.utmSource) {
          addNested(nestedUtm, sanitizeMapKey(ctx.utmSource, ''), { matches: 1 });
        }
      }
    });

    if (Object.keys(nestedLocale).length) {
      analyticsUpdates.localeCounts = Object.fromEntries(
        Object.entries(nestedLocale).map(([k, v]) => [k, inc(v)])
      );
    }
    if (Object.keys(nestedArchetype).length) {
      analyticsUpdates.archetypeCounts = Object.fromEntries(
        Object.entries(nestedArchetype).map(([k, v]) => [k, inc(v)])
      );
    }

    analyticsUpdates.coopMoves = inc(humanCoops);
    analyticsUpdates.betrayMoves = inc(humanBetrays);
    analyticsUpdates.r1Coops = inc(humanR1Coops);
    analyticsUpdates.r1Total = inc(humanR1Total);
    analyticsUpdates.retaliateCount = inc(humanRetalCount);
    analyticsUpdates.retaliateOpp = inc(humanRetalOpp);
    analyticsUpdates.forgiveCount = inc(humanForgiveCount);
    analyticsUpdates.forgiveOpp = inc(humanForgiveOpp);
    analyticsUpdates.lateBetrays = inc(humanLateBetrays);
    analyticsUpdates.lateTotal = inc(humanLateTotal);
    analyticsUpdates.coopDecisionMsSum = inc(humanCoopMsSum);
    analyticsUpdates.coopDecisionCount = inc(humanCoopMsCount);
    analyticsUpdates.betrayDecisionMsSum = inc(humanBetrayMsSum);
    analyticsUpdates.betrayDecisionCount = inc(humanBetrayMsCount);

    if (!isCancelled) {
      for (const [k, v] of Object.entries(mkSum)) {
        analyticsUpdates[`markov_${k}`] = inc(v);
      }
      analyticsUpdates.afterBetrayedMsSum = inc(afterBetrayedMsSum);
      analyticsUpdates.afterBetrayedMsCount = inc(afterBetrayedMsCount);
      analyticsUpdates.afterCoopMsSum = inc(afterCoopMsSum);
      analyticsUpdates.afterCoopMsCount = inc(afterCoopMsCount);
      analyticsUpdates.r1DecisionMsSum = inc(r1DecisionMsSum);
      analyticsUpdates.r1DecisionMsCount = inc(r1DecisionMsCount);
      analyticsUpdates.impulsiveCount = inc(impulsiveCount);
      analyticsUpdates.deliberativeCount = inc(deliberativeCount);
      analyticsUpdates.decisionSamples = inc(decisionSamples);
      analyticsUpdates.maxBBStreakSum = inc(maxBBStreakSum);
      analyticsUpdates.maxBBStreakCount = inc(maxBBStreakCount);
      analyticsUpdates.forgiveLatencySum = inc(forgiveLatencySum);
      analyticsUpdates.forgiveLatencyCount = inc(forgiveLatencyCount);
      analyticsUpdates.probeCount = inc(probeCount);
      analyticsUpdates.probeOpp = inc(probeOpp);
      analyticsUpdates.carryoverBetrayedR1Coops = inc(carryoverBetrayedR1Coops);
      analyticsUpdates.carryoverBetrayedR1Total = inc(carryoverBetrayedR1Total);
      analyticsUpdates.carryoverCleanR1Coops = inc(carryoverCleanR1Coops);
      analyticsUpdates.carryoverCleanR1Total = inc(carryoverCleanR1Total);

      if (Object.keys(nestedCountry).length) analyticsUpdates.countryStats = wrapNestedInc(nestedCountry);
      if (Object.keys(nestedRegion).length) analyticsUpdates.regionStats = wrapNestedInc(nestedRegion);
      if (Object.keys(nestedHour).length) analyticsUpdates.hourStats = wrapNestedInc(nestedHour);
      if (Object.keys(nestedDayOfWeek).length) analyticsUpdates.dayOfWeekStats = wrapNestedInc(nestedDayOfWeek);
      if (Object.keys(nestedDevice).length) analyticsUpdates.deviceStats = wrapNestedInc(nestedDevice);
      if (Object.keys(nestedOs).length) analyticsUpdates.osStats = wrapNestedInc(nestedOs);
      if (Object.keys(nestedBrowser).length) analyticsUpdates.browserStats = wrapNestedInc(nestedBrowser);
      if (Object.keys(nestedReferrer).length) analyticsUpdates.referrerStats = wrapNestedInc(nestedReferrer);
      if (Object.keys(nestedUtm).length) analyticsUpdates.utmStats = wrapNestedInc(nestedUtm);
    }

    let ccCount = 0;
    let uniCount = 0;
    let bbCount = 0;
    const nestedBuckets = {};
    for (const h of this.history) {
      if (h.p1 === 'C' && h.p2 === 'C') ccCount += 1;
      else if (h.p1 === 'B' && h.p2 === 'B') bbCount += 1;
      else uniCount += 1;

      const bucket = getRoundBucket(h.round);
      let bCoops = 0;
      let bTotal = 0;
      if (!p1.isBot && h.p1DecisionKind !== 'auto_timeout') {
        bTotal += 1;
        if (h.p1 === 'C') bCoops += 1;
      }
      if (!p2.isBot && h.p2DecisionKind !== 'auto_timeout') {
        bTotal += 1;
        if (h.p2 === 'C') bCoops += 1;
      }
      if (bTotal > 0) {
        addNested(nestedBuckets, bucket, { coops: bCoops, total: bTotal });
      }
    }
    if (Object.keys(nestedBuckets).length) {
      analyticsUpdates.roundBuckets = wrapNestedInc(nestedBuckets);
    }
    analyticsUpdates.outcomeCC = inc(ccCount);
    analyticsUpdates.outcomeUnilateral = inc(uniCount);
    analyticsUpdates.outcomeBB = inc(bbCount);

    const allRef = db.collection('analytics').doc('all');
    const dKey = todayKey();
    const dailyRef = db.collection('analytics').doc(dKey);
    batch.set(allRef, { periodKey: 'all', ...analyticsUpdates }, { merge: true });
    batch.set(dailyRef, { periodKey: dKey, ...analyticsUpdates }, { merge: true });
    await batch.commit();

    if (isCancelled) return;

    const isWoEnd = reason === 'wo_inactivity' || reason === 'wo_disconnect_win';
    for (const { slot, m } of [
      { slot: p1, m: m0 },
      { slot: p2, m: m1 }
    ]) {
      if (slot.isBot || !slot.uid || slot.isControlledQa) continue;
      const isPenaltyLoser = isWoEnd && slot.index === loserSlotIndex;
      const newAvg = await this.updatePlayerProfile(slot, m, roundsCount, isPenaltyLoser, nowIso);
      const client = this.getClient(slot);
      if (client) {
        if (typeof newAvg === 'number') client.rankedAvg = newAvg;
        safeSend(client.ws, { type: 'stats_updated' });
      }
    }
  }

  async updatePlayerProfile(slot, m, roundsCount, isPenaltyLoser, nowIso) {
    const playerRef = db.collection('players').doc(slot.uid);
    const patternRef = db.collection('ghosts').doc(slot.uid);
    const addedRounds = roundsCount + (isPenaltyLoser ? 3 : 0);

    let resultAvg = null;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists) return;
      const data = snap.data();

      const rankedCoins = Number(data.rankedCoins || 0) + slot.score;
      const rankedRounds = Number(data.rankedRounds || 0) + addedRounds;
      const rankedMatches = Number(data.rankedMatches || 0) + 1;
      const rankedAvg = rankedRounds > 0 ? Number((rankedCoins / rankedRounds).toFixed(4)) : 0;
      const rankScore = computeBayesianRankScore(rankedCoins, rankedRounds);
      resultAvg = rankedAvg;

      const updatedStats = {
        coops: Number(data.coops || 0) + m.coops,
        betrays: Number(data.betrays || 0) + m.betrays,
        r1Coops: Number(data.r1Coops || 0) + m.r1Coops,
        r1Total: Number(data.r1Total || 0) + m.r1Total,
        retaliateCount: Number(data.retaliateCount || 0) + m.retaliateCount,
        retaliateOpp: Number(data.retaliateOpp || 0) + m.retaliateOpp,
        forgiveCount: Number(data.forgiveCount || 0) + m.forgiveCount,
        forgiveOpp: Number(data.forgiveOpp || 0) + m.forgiveOpp,
        lateBetrays: Number(data.lateBetrays || 0) + m.lateBetrays,
        lateTotal: Number(data.lateTotal || 0) + m.lateTotal
      };

      const prof = computeMetricsProfile(updatedStats);

      tx.update(playerRef, {
        ...updatedStats,
        rankedCoins,
        rankedRounds,
        rankedMatches,
        rankedAvg,
        rankScore,
        totalMatches: rankedMatches,
        totalRounds: rankedRounds,
        archetype: prof.archetype,
        coopDecisionMsSum: Number(data.coopDecisionMsSum || 0) + m.coopDecisionMsSum,
        coopDecisionCount: Number(data.coopDecisionCount || 0) + m.coopDecisionCount,
        betrayDecisionMsSum: Number(data.betrayDecisionMsSum || 0) + m.betrayDecisionMsSum,
        betrayDecisionCount: Number(data.betrayDecisionCount || 0) + m.betrayDecisionCount,
        updatedAt: nowIso
      });

      // Store anonymous pattern without @handle
      if (
        rankedMatches >= MIN_PATTERN_MATCHES &&
        prof.totalMoves >= MIN_PATTERN_ROUNDS &&
        prof.retaliateOpp >= MIN_PATTERN_RETAL_OPP
      ) {
        tx.set(patternRef, {
          uid: slot.uid,
          rankedAvg,
          archetype: prof.archetype,
          r1: prof.axes.r1,
          retal: prof.axes.retal,
          forgive: prof.axes.forgive,
          greed: prof.axes.greed,
          coopPct: prof.coopPct,
          totalMoves: prof.totalMoves,
          retaliateOpp: prof.retaliateOpp,
          matches: rankedMatches,
          updatedAt: nowIso
        });
      } else {
        tx.delete(patternRef);
      }
    });
    return resultAvg;
  }
}

/* ============================================================================
   WEBSOCKET CONNECTION HANDLING (Zod-validated + rate-limited + reconnect)
   ============================================================================ */
const localeEnum = z.enum(['en', 'pt', 'es', 'fr', 'de', 'ja', 'ko', 'zh']);

const ALLOWED_UI_EVENTS = z.enum([
  'lobby_view',
  'queue_join',
  'queue_cancel',
  'guide_open',
  'share_open',
  'share_native',
  'share_download_png',
  'share_copy_link',
  'share_include_bot',
  'guest_to_ranked',
  'lab_started',
  'lab_completed',
  'result_rendered',
  'result_render_failed',
  'result_retry'
]);

function pushRecent(arr, value, max = 4) {
  if (!value) return;
  const idx = arr.indexOf(value);
  if (idx !== -1) arr.splice(idx, 1);
  arr.push(value);
  if (arr.length > max) arr.splice(0, arr.length - max);
}

async function recordUiEvent(eventName, meta = {}) {
  if (meta.isQa) return true;
  const inc = (n) => FieldValue.increment(n);
  const updates = {
    events: { [eventName]: inc(1) },
    updatedAt: new Date().toISOString()
  };
  const utm = meta.utmSource ? sanitizeMapKey(meta.utmSource, '', false).slice(0, 32) : '';
  if (utm) {
    updates.utmStats = { [utm]: { events: inc(1) } };
  }
  if (eventName === 'lobby_view') {
    const pathKey = landingPathToKey(meta.landingPath || '/');
    updates.landingPathStats = { [pathKey]: { views: inc(1) } };
    const refDomain = meta.referrerDomain ? sanitizeMapKey(meta.referrerDomain, 'direct', true) : '';
    if (refDomain) {
      updates.referrerStats = { [refDomain]: { views: inc(1) } };
    }
  }
  try {
    const batch = db.batch();
    batch.set(db.collection('analytics').doc('all'), { periodKey: 'all', ...updates }, { merge: true });
    batch.set(db.collection('analytics').doc(todayKey()), { periodKey: todayKey(), ...updates }, { merge: true });
    await batch.commit();
    return true;
  } catch (err) {
    console.warn('UI event skipped:', err.message);
    return false;
  }
}

const wsMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ping') }),
  z.object({
    type: z.literal('auth'),
    idToken: z.string().max(4096).nullable().optional(),
    locale: localeEnum.optional(),
    context: z.record(z.unknown()).nullable().optional(),
    qaToken: z.string().max(256).optional(),
    qaRunId: z.string().max(64).optional()
  }),
  z.object({ type: z.literal('set_locale'), locale: localeEnum }),
  z.object({
    type: z.literal('ui_event'),
    event: ALLOWED_UI_EVENTS,
    utmSource: z.string().max(64).optional(),
    landingPath: z.string().max(64).optional(),
    referrerDomain: z.string().max(128).optional(),
    deviceType: z.string().max(32).optional()
  }),
  z.object({
    type: z.literal('queue_join'),
    locale: localeEnum.optional(),
    context: z.record(z.unknown()).nullable().optional()
  }),
  z.object({ type: z.literal('queue_cancel') }),
  z.object({
    type: z.literal('move'),
    choice: z.enum(['C', 'B']),
    round: z.number().int().min(1).max(100).optional(),
    requestId: z.string().max(64).optional()
  }),
  z.object({ type: z.literal('leave_match') }),
  z.object({
    type: z.literal('reconnect'),
    matchId: z.string().min(1).max(100),
    reconnectToken: z.string().min(8).max(128)
  }),
  z.object({
    type: z.literal('lab_start'),
    length: z.union([z.literal(4), z.literal(6), z.literal(10)]),
    locale: localeEnum.optional()
  }),
  z.object({ type: z.literal('lab_next') }),
  z.object({ type: z.literal('lab_exit') })
]);

function startLabMatchForClient(client, sess) {
  const idx = sess.completed.length;
  if (idx >= sess.total) return;
  const botId = sess.order[idx];
  const oppDef = createStrategyBot(botId, secureRng);
  const oppAlias = BOT_ALIASES[crypto.randomInt(0, BOT_ALIASES.length)];

  const room = new MatchRoom({
    mode: 'lab',
    labSessionId: sess.id,
    labProgress: { current: idx + 1, total: sess.total, completed: false },
    p1: {
      isBot: false,
      isControlledQa: client.isControlledQa,
      qaRunId: client.qaRunId,
      clientId: client.id,
      uid: client.uid,
      guestId: client.uid ? null : client.guestId,
      handle: client.handle || client.guestHandle,
      locale: client.locale,
      context: null // Lab sessions stay strictly outside public/human analytics
    },
    p2: { isBot: true, botDef: oppDef, handle: oppAlias }
  });
  room.start();
}

wss.on('connection', (ws, req) => {
  const clientId = crypto.randomUUID();
  const guestToken = generateGuestToken(12);
  const geoMeta = resolveRequestCountry(req);
  const uaMeta = parseCoarseUserAgent(req?.headers?.['user-agent']);
  const serverMeta = {
    continent: geoMeta.continent,
    osFamily: uaMeta.osFamily,
    browserFamily: uaMeta.browserFamily
  };
  const client = {
    id: clientId,
    ws,
    uid: null,
    handle: null,
    guestId: `g_${guestToken}`,
    guestHandle: `@guest_${guestToken.slice(0, 8)}`,
    rankedAvg: null,
    locale: 'en',
    headerCountry: geoMeta.country,
    serverMeta,
    context: sanitizeClientContext({}, 'en', geoMeta.country, serverMeta),
    isControlledQa: false,
    qaRunId: null,
    labSessionId: null,
    matchId: null,
    slotIndex: null,
    mmTimer: null,
    queueJoinedAt: null,
    recentBotIds: [],
    recentAliases: [],
    isAlive: true,
    rateWindowStart: Date.now(),
    rateCount: 0
  };
  clients.set(clientId, client);

  ws.on('pong', () => {
    client.isAlive = true;
  });

  ws.on('message', async (raw) => {
    const now = Date.now();
    if (now - client.rateWindowStart > 10_000) {
      client.rateWindowStart = now;
      client.rateCount = 0;
    }
    client.rateCount += 1;
    if (client.rateCount > 40) {
      safeSend(ws, { type: 'error', code: 'rate_limited' });
      return;
    }

    let parsedRaw;
    try {
      parsedRaw = JSON.parse(raw.toString());
    } catch {
      safeSend(ws, { type: 'error', code: 'invalid_json' });
      return;
    }

    const parsed = wsMessageSchema.safeParse(parsedRaw);
    if (!parsed.success) {
      safeSend(ws, { type: 'error', code: 'invalid_message' });
      return;
    }
    const msg = parsed.data;

    if (msg.type === 'ping') {
      safeSend(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'auth') {
      if (msg.locale) client.locale = msg.locale;
      if (msg.context !== undefined) {
        client.context = sanitizeClientContext(msg.context || {}, client.locale, client.headerCountry, client.serverMeta);
      } else if (!client.context) {
        client.context = sanitizeClientContext({}, client.locale, client.headerCountry, client.serverMeta);
      }
      if (QA_SHARED_SECRET && safeEqualSecret(msg.qaToken, QA_SHARED_SECRET)) {
        client.isControlledQa = true;
        client.qaRunId = sanitizeMapKey(msg.qaRunId, 'qa');
      } else {
        client.isControlledQa = false;
        client.qaRunId = null;
      }
      if (msg.idToken) {
        const decoded = await verifyBearerToken(`Bearer ${msg.idToken}`);
        if (decoded) {
          client.uid = decoded.uid;
          try {
            const pSnap = await db.collection('players').doc(decoded.uid).get();
            if (pSnap.exists) {
              const pData = pSnap.data();
              client.handle = `@${pData.handle}`;
              client.rankedAvg = Number(pData.rankedAvg || 0);
            }
          } catch {
            // ignore profile read error
          }
        }
      } else {
        client.uid = null;
        client.handle = null;
        client.rankedAvg = null;
      }
      return;
    }

    if (msg.type === 'set_locale') {
      client.locale = msg.locale;
      return;
    }

    if (msg.type === 'reconnect') {
      const tokenInfo = activeReconnectTokens.get(msg.reconnectToken);
      if (!tokenInfo || tokenInfo.matchId !== msg.matchId) {
        safeSend(ws, { type: 'reconnect_failed', reason: 'invalid_token' });
        return;
      }
      const room = matches.get(tokenInfo.matchId);
      if (room && !room.ended) {
        room.handleReconnect(tokenInfo.slotIndex, client);
        return;
      }
      const finished = recentMatchEnds.get(msg.reconnectToken);
      if (finished && finished.payload?.matchId === msg.matchId) {
        safeSend(ws, finished.payload);
        return;
      }
      safeSend(ws, { type: 'reconnect_failed', reason: 'match_expired' });
      return;
    }

    if (msg.type === 'lab_start') {
      removeFromQueue(clientId);
      if (client.matchId) {
        const old = matches.get(client.matchId);
        if (old) old.handleForfeit(client.slotIndex);
        client.matchId = null;
      }
      if (msg.locale) client.locale = msg.locale;
      const basePool = msg.length === 4 ? LAB_CAMPAIGN.slice(0, 4) : msg.length === 6 ? [...LAB_CAMPAIGN] : [...LAB_EXTENDED_10];
      const sessId = `lab_${crypto.randomBytes(8).toString('hex')}`;
      const sess = {
        id: sessId,
        ownerClientId: client.id,
        total: msg.length,
        order: shuffleArray(basePool, secureRng),
        completed: [],
        updatedAt: Date.now()
      };
      labSessions.set(sessId, sess);
      client.labSessionId = sessId;
      startLabMatchForClient(client, sess);
      return;
    }

    if (msg.type === 'lab_next') {
      if (!client.labSessionId) {
        safeSend(ws, { type: 'error', code: 'no_lab_session' });
        return;
      }
      const sess = labSessions.get(client.labSessionId);
      if (!sess || sess.completed.length >= sess.total) {
        client.labSessionId = null;
        safeSend(ws, { type: 'error', code: 'lab_finished' });
        return;
      }
      if (client.matchId) {
        const old = matches.get(client.matchId);
        if (old) old.handleForfeit(client.slotIndex);
        client.matchId = null;
      }
      startLabMatchForClient(client, sess);
      return;
    }

    if (msg.type === 'lab_exit') {
      if (client.labSessionId) {
        labSessions.delete(client.labSessionId);
        client.labSessionId = null;
      }
      if (client.matchId) {
        const old = matches.get(client.matchId);
        if (old && old.mode === 'lab') old.handleForfeit(client.slotIndex);
        client.matchId = null;
      }
      return;
    }

    if (msg.type === 'ui_event') {
      recordUiEvent(msg.event, {
        utmSource: msg.utmSource,
        landingPath: msg.landingPath || client.context?.landingPath,
        referrerDomain: msg.referrerDomain || client.context?.referrerDomain,
        country: client.headerCountry,
        isQa: client.isControlledQa
      }).catch(() => {});
      return;
    }

    if (msg.type === 'queue_join') {
      if (isShuttingDown) {
        safeSend(ws, { type: 'error', code: 'server_draining' });
        return;
      }
      removeFromQueue(clientId);
      if (client.labSessionId) {
        labSessions.delete(client.labSessionId);
        client.labSessionId = null;
      }
      if (client.matchId) {
        const old = matches.get(client.matchId);
        if (old) old.handleForfeit(client.slotIndex);
        client.matchId = null;
      }
      if (msg.locale) client.locale = msg.locale;
      if (msg.context !== undefined) {
        client.context = sanitizeClientContext(msg.context || {}, client.locale, client.headerCountry, client.serverMeta);
      } else if (!client.context) {
        client.context = sanitizeClientContext({}, client.locale, client.headerCountry, client.serverMeta);
      }

      const joinedAt = Date.now();
      client.queueJoinedAt = joinedAt;
      recordUiEvent('queue_join', {
        isQa: client.isControlledQa,
        landingPath: client.context?.landingPath
      }).catch(() => {});

      // Pair with another waiting external client immediately (prevent self-pairing by clientId or uid)
      const skipped = [];
      while (queue.length > 0) {
        const otherId = queue.shift();
        const other = clients.get(otherId);
        if (!other || other.ws.readyState !== WebSocket.OPEN) continue;
        if (other.id === clientId || (client.uid && other.uid === client.uid)) {
          skipped.push(otherId);
          continue;
        }
        if (other.mmTimer) {
          clearTimeout(other.mmTimer);
          other.mmTimer = null;
        }
        const waitMs = other.queueJoinedAt ? Math.max(0, Date.now() - other.queueJoinedAt) : 0;
        other.queueJoinedAt = null;
        client.queueJoinedAt = null;
        for (const sId of skipped) queue.push(sId);
        const room = new MatchRoom({
          mode: 'ranked',
          queueWaitMs: waitMs,
          p1: {
            isBot: false,
            isControlledQa: client.isControlledQa,
            qaRunId: client.qaRunId,
            clientId: client.id,
            uid: client.uid,
            guestId: client.uid ? null : client.guestId,
            handle: client.handle || client.guestHandle,
            locale: client.locale,
            context: client.context
          },
          p2: {
            isBot: false,
            isControlledQa: other.isControlledQa,
            qaRunId: other.qaRunId,
            clientId: other.id,
            uid: other.uid,
            guestId: other.uid ? null : other.guestId,
            handle: other.handle || other.guestHandle,
            locale: other.locale,
            context: other.context
          }
        });
        room.start();
        return;
      }
      for (const sId of skipped) queue.push(sId);

      // Single queue wait -> 5s cold-start silent fallback to rank-matched pattern OR weighted human-like bot
      queue.push(clientId);
      safeSend(ws, { type: 'queue_waiting' });

      client.mmTimer = setTimeout(async () => {
        client.mmTimer = null;
        removeFromQueue(clientId);
        if (!clients.has(clientId) || client.matchId || isShuttingDown) return;

        const waitMs = client.queueJoinedAt ? Math.max(0, Date.now() - client.queueJoinedAt) : MATCHMAKING_TIMEOUT_MS;
        client.queueJoinedAt = null;

        const patternPool = await getRankedPatternPool();
        const filtered = patternPool.filter((p) => !client.uid || p.uid !== client.uid);
        const oppDef = pickSilentOpponent(filtered, client.rankedAvg, secureRng, client.recentBotIds);
        const aliasCandidates = BOT_ALIASES.filter((a) => !client.recentAliases.includes(a));
        const aliasPool = aliasCandidates.length > 0 ? aliasCandidates : BOT_ALIASES;
        const oppAlias = aliasPool[crypto.randomInt(0, aliasPool.length)];
        pushRecent(client.recentBotIds, oppDef.id, 4);
        pushRecent(client.recentAliases, oppAlias, 4);

        const room = new MatchRoom({
          mode: 'ranked',
          queueWaitMs: waitMs,
          p1: {
            isBot: false,
            isControlledQa: client.isControlledQa,
            qaRunId: client.qaRunId,
            clientId: client.id,
            uid: client.uid,
            guestId: client.uid ? null : client.guestId,
            handle: client.handle || client.guestHandle,
            locale: client.locale,
            context: client.context
          },
          p2: { isBot: true, botDef: oppDef, handle: oppAlias }
        });
        room.start();
      }, MATCHMAKING_TIMEOUT_MS);
      return;
    }

    if (msg.type === 'queue_cancel') {
      const wasWaiting = Boolean(client.mmTimer || queue.includes(clientId));
      removeFromQueue(clientId);
      client.queueJoinedAt = null;
      if (wasWaiting) {
        recordUiEvent('queue_cancel', { isQa: client.isControlledQa }).catch(() => {});
      }
      return;
    }

    if (msg.type === 'move' && client.matchId) {
      const room = matches.get(client.matchId);
      if (room && client.slotIndex !== null) {
        room.submitMove(client.slotIndex, msg.choice, false, {
          round: msg.round,
          requestId: msg.requestId
        });
      }
      return;
    }

    if (msg.type === 'leave_match' && client.matchId) {
      const room = matches.get(client.matchId);
      if (room && client.slotIndex !== null) {
        room.handleForfeit(client.slotIndex);
      }
      client.matchId = null;
      client.slotIndex = null;
    }
  });

  ws.on('close', () => {
    removeFromQueue(clientId);
    if (client.matchId) {
      const room = matches.get(client.matchId);
      if (room && client.slotIndex !== null) {
        room.handleDisconnect(client.slotIndex);
      }
    }
    clients.delete(clientId);
  });
});

setInterval(() => {
  for (const c of clients.values()) {
    if (!c.isAlive) {
      c.ws.terminate();
      continue;
    }
    c.isAlive = false;
    c.ws.ping();
  }
}, 25_000).unref();

/* ============================================================================
   REST API ENDPOINTS
   ============================================================================ */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, activeMatches: matches.size });
});

app.get('/api/leaderboard', async (_req, res) => {
  try {
    const snap = await db.collection('players').limit(100).get();
    const entries = snap.docs
      .map((d) => {
        const x = d.data();
        const coins = Number(x.rankedCoins || 0);
        const rounds = Number(x.rankedRounds || 0);
        const avg = rounds > 0 ? Number((coins / rounds).toFixed(4)) : Number(x.rankedAvg || 0);
        const rankScore =
          typeof x.rankScore === 'number' ? x.rankScore : computeBayesianRankScore(coins, rounds);
        return {
          uid: x.uid || d.id,
          handle: x.handle,
          avg,
          rankScore,
          matches: Number(x.rankedMatches || 0),
          rounds,
          coins
        };
      })
      .filter((e) => e.matches > 0)
      .sort((a, b) => {
        if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
        if (b.avg !== a.avg) return b.avg - a.avg;
        if (b.matches !== a.matches) return b.matches - a.matches;
        return b.coins - a.coins;
      })
      .slice(0, 50)
      .map(({ uid: _uid, coins: _coins, rounds: _rounds, ...rest }) => rest);
    res.json({ entries });
  } catch (err) {
    console.error('Leaderboard error:', err.message);
    res.json({ entries: [] });
  }
});

// Private Owner Analytics Overview (strictly admin-only)
app.get('/api/admin/analytics/overview', adminLimiter, requireAdmin, async (_req, res) => {
  try {
    const allSnap = await db.collection('analytics').doc('all').get();
    const allDoc = allSnap.exists ? allSnap.data() : {};

    const dayKeys = lastNDayKeys(14);
    const dayRefs = dayKeys.map((k) => db.collection('analytics').doc(k));
    const daySnaps = await db.getAll(...dayRefs);
    const daily = dayKeys.map((key, idx) => {
      const d = daySnaps[idx].exists ? daySnaps[idx].data() : {};
      const coops = Number(d.coopMoves ?? d.humanCoops ?? 0);
      const betrays = Number(d.betrayMoves ?? d.humanBetrays ?? 0);
      const total = coops + betrays;
      return {
        date: key.replace('daily_', ''),
        matches: Number(d.matches || 0),
        rounds: Number(d.totalRounds || 0),
        coopPct: total > 0 ? Math.round((coops / total) * 100) : null,
        turingTotal: Number(d.turingTotal || 0),
        turingCorrect: Number(d.turingCorrect || 0)
      };
    });

    const matchesSnap = await db.collection('matches').orderBy('finishedAt', 'desc').limit(250).get();
    const playersSnap = await db.collection('players').limit(500).get();
    const ghostsSnap = await db.collection('ghosts').limit(200).get();

    const endReasons = {};
    const locales = {};
    const opponentKinds = { real_human: 0, ranked_pattern: 0, bot: 0 };
    const botStats = {};
    const turingBotMap = {};
    let biasHumanOppCoops = 0;
    let biasHumanOppMoves = 0;
    let biasHumanN = 0;
    let biasBotOppCoops = 0;
    let biasBotOppMoves = 0;
    let biasBotN = 0;

    const bucketCounts = {
      r1: { c: 0, t: 0 },
      r2: { c: 0, t: 0 },
      r3: { c: 0, t: 0 },
      r4: { c: 0, t: 0 },
      r5: { c: 0, t: 0 },
      r6_8: { c: 0, t: 0 },
      r9_12: { c: 0, t: 0 },
      r13p: { c: 0, t: 0 }
    };

    let humanMovesSample = 0;
    let humanCoopsSample = 0;
    let turingFromMatches = 0;
    let turingCorrectFromMatches = 0;

    const recordTuringSample = (reveal, oppIsP2, history) => {
      if (!reveal || !reveal.guessed) return;
      turingFromMatches++;
      if (reveal.correct) turingCorrectFromMatches++;
      const id = reveal.opponentId || reveal.kind || 'unknown';
      if (!turingBotMap[id]) {
        turingBotMap[id] = { total: 0, correct: 0, guessedHuman: 0, msSum: 0, msCount: 0 };
      }
      turingBotMap[id].total++;
      if (reveal.correct) turingBotMap[id].correct++;
      if (reveal.guessHuman) turingBotMap[id].guessedHuman++;
      if (Number(reveal.decisionMs) > 0) {
        turingBotMap[id].msSum += Number(reveal.decisionMs);
        turingBotMap[id].msCount++;
      }

      if (typeof reveal.guessHuman === 'boolean' && Array.isArray(history) && history.length > 0) {
        let oppCoops = 0;
        for (const h of history) {
          const mv = oppIsP2 ? h.p2 : h.p1;
          if (mv === 'C') oppCoops++;
        }
        if (reveal.guessHuman) {
          biasHumanOppCoops += oppCoops;
          biasHumanOppMoves += history.length;
          biasHumanN++;
        } else {
          biasBotOppCoops += oppCoops;
          biasBotOppMoves += history.length;
          biasBotN++;
        }
      }
    };

    for (const doc of matchesSnap.docs) {
      const m = doc.data();
      endReasons[m.endReason || 'unknown'] = (endReasons[m.endReason || 'unknown'] || 0) + 1;
      for (const loc of m.locales || []) {
        locales[loc] = (locales[loc] || 0) + 1;
      }

      if (!m.p1IsBot && m.p1OpponentKind) {
        opponentKinds[m.p1OpponentKind] = (opponentKinds[m.p1OpponentKind] || 0) + 1;
        const botId = m.turingReveals?.slot0?.opponentId || m.p1OpponentKind;
        if (!botStats[botId]) botStats[botId] = { matches: 0, playerScoreSum: 0, oppScoreSum: 0, roundsSum: 0 };
        botStats[botId].matches++;
        botStats[botId].playerScoreSum += Number(m.p1Score || 0);
        botStats[botId].oppScoreSum += Number(m.p2Score || 0);
        botStats[botId].roundsSum += Number(m.roundsCount || 0);
      }
      if (!m.p2IsBot && m.p2OpponentKind) {
        opponentKinds[m.p2OpponentKind] = (opponentKinds[m.p2OpponentKind] || 0) + 1;
      }

      for (const h of m.history || []) {
        const bk = getRoundBucket(Number(h.round || 1));
        if (!m.p1IsBot) {
          bucketCounts[bk].t++;
          humanMovesSample++;
          if (h.p1 === 'C') {
            bucketCounts[bk].c++;
            humanCoopsSample++;
          }
        }
        if (!m.p2IsBot) {
          bucketCounts[bk].t++;
          humanMovesSample++;
          if (h.p2 === 'C') {
            bucketCounts[bk].c++;
            humanCoopsSample++;
          }
        }
      }

      recordTuringSample(m.turingReveals?.slot0, true, m.history);
      recordTuringSample(m.turingReveals?.slot1, false, m.history);
    }

    const totalHumanCoops = Number(allDoc.coopMoves ?? allDoc.humanCoops ?? humanCoopsSample);
    const totalHumanBetrays = Number(
      allDoc.betrayMoves ?? allDoc.humanBetrays ?? Math.max(0, humanMovesSample - humanCoopsSample)
    );
    const totalMoves = totalHumanCoops + totalHumanBetrays;

    const r1C = Number(allDoc.r1Coops ?? allDoc.humanR1Coops ?? 0);
    const r1T = Number(allDoc.r1Total ?? allDoc.humanR1Total ?? 0);
    const retC = Number(allDoc.retaliateCount ?? allDoc.humanRetalCount ?? 0);
    const retT = Number(allDoc.retaliateOpp ?? allDoc.humanRetalOpp ?? 0);
    const fgC = Number(allDoc.forgiveCount ?? allDoc.humanForgiveCount ?? 0);
    const fgT = Number(allDoc.forgiveOpp ?? allDoc.humanForgiveOpp ?? 0);

    const avgOf = (sum, cnt, digits = 0) => {
      const c = Number(cnt || 0);
      if (c <= 0) return 0;
      const val = Number(sum || 0) / c;
      return digits > 0 ? Number(val.toFixed(digits)) : Math.round(val);
    };
    const pctOf = (num, den, digits = 1) => {
      const d = Number(den || 0);
      if (d <= 0) return 0;
      return Number(((Number(num || 0) / d) * 100).toFixed(digits));
    };

    const coopMs = avgOf(allDoc.coopDecisionMsSum, allDoc.coopDecisionCount);
    const betrayMs = avgOf(allDoc.betrayDecisionMsSum, allDoc.betrayDecisionCount);
    const r1DecisionMs = avgOf(allDoc.r1DecisionMsSum, allDoc.r1DecisionMsCount);
    const afterBetrayedMs = avgOf(allDoc.afterBetrayedMsSum, allDoc.afterBetrayedMsCount);
    const afterCoopMs = avgOf(allDoc.afterCoopMsSum, allDoc.afterCoopMsCount);
    const avgTuringDecisionMs = avgOf(allDoc.turingDecisionMsSum, allDoc.turingDecisionCount);
    const avgDurationSec = Number(allDoc.durationCount || 0) > 0
      ? Number((Number(allDoc.durationMsSum || 0) / Number(allDoc.durationCount) / 1000).toFixed(1))
      : 0;
    const socialEfficiencyPct = avgOf(allDoc.socialEfficiencySum, allDoc.socialEfficiencyCount, 1);
    const avgScoreGap = avgOf(allDoc.scoreGapSum, allDoc.durationCount, 2);
    const avgMaxBBStreak = avgOf(allDoc.maxBBStreakSum, allDoc.maxBBStreakCount, 2);
    const avgForgiveLatency = avgOf(allDoc.forgiveLatencySum, allDoc.forgiveLatencyCount, 2);
    const probeRatePct = pctOf(allDoc.probeCount, allDoc.probeOpp, 1);
    const impulsivePct = pctOf(allDoc.impulsiveCount, allDoc.decisionSamples, 1);
    const deliberativePct = pctOf(allDoc.deliberativeCount, allDoc.decisionSamples, 1);

    const turT = Number(allDoc.turingTotal || turingFromMatches);
    const turC = Number(allDoc.turingCorrect || turingCorrectFromMatches);

    const markov = {
      pC_CC: pctOf(allDoc.markov_ccC, allDoc.markov_ccT, 1),
      pC_CB: pctOf(allDoc.markov_cbC, allDoc.markov_cbT, 1),
      pC_BC: pctOf(allDoc.markov_bcC, allDoc.markov_bcT, 1),
      pC_BB: pctOf(allDoc.markov_bbC, allDoc.markov_bbT, 1),
      ccT: Number(allDoc.markov_ccT || 0),
      cbT: Number(allDoc.markov_cbT || 0),
      bcT: Number(allDoc.markov_bcT || 0),
      bbT: Number(allDoc.markov_bbT || 0)
    };

    const carryover = {
      r1CoopAfterBetrayedPct: pctOf(allDoc.carryoverBetrayedR1Coops, allDoc.carryoverBetrayedR1Total, 1),
      r1CoopAfterBetrayedTotal: Number(allDoc.carryoverBetrayedR1Total || 0),
      r1CoopCleanPct: pctOf(allDoc.carryoverCleanR1Coops, allDoc.carryoverCleanR1Total, 1),
      r1CoopCleanTotal: Number(allDoc.carryoverCleanR1Total || 0)
    };

    const byCountry = Object.entries(allDoc.countryStats || {})
      .map(([country, v]) => ({
        country,
        matches: Number(v.matches || 0),
        coopPct: pctOf(v.coops, v.moves, 1),
        r1CoopPct: pctOf(v.r1Coops, v.r1Total, 1)
      }))
      .sort((a, b) => b.matches - a.matches);

    const byRegion = Object.entries(allDoc.regionStats || {})
      .map(([region, v]) => ({
        region,
        matches: Number(v.matches || 0),
        coopPct: pctOf(v.coops, v.moves, 1)
      }))
      .sort((a, b) => b.matches - a.matches);

    const hourMap = allDoc.hourStats || {};
    const byLocalHour = Array.from({ length: 24 }, (_, hour) => {
      const v = hourMap[String(hour)] || {};
      return {
        hour,
        matches: Number(v.matches || 0),
        coopPct: Number(v.moves || 0) > 0 ? pctOf(v.coops, v.moves, 1) : null
      };
    });

    const deviceOrder = ['mobile', 'tablet', 'desktop'];
    const devMap = allDoc.deviceStats || {};
    const byDevice = deviceOrder
      .filter((d) => devMap[d])
      .map((device) => {
        const v = devMap[device];
        return {
          device,
          matches: Number(v.matches || 0),
          coopPct: pctOf(v.coops, v.moves, 1),
          impulsivePct: pctOf(v.impulsive, v.decisionSamples, 1),
          deliberativePct: pctOf(v.deliberative, v.decisionSamples, 1)
        };
      });

    const byOs = Object.entries(allDoc.osStats || {})
      .map(([os, v]) => ({ os, matches: Number(v.matches || 0) }))
      .sort((a, b) => b.matches - a.matches);

    const referrers = Object.entries(allDoc.referrerStats || {})
      .map(([domain, v]) => ({ domain, matches: Number(v.matches || 0) }))
      .sort((a, b) => b.matches - a.matches)
      .slice(0, 12);

    const utmSources = Object.entries(allDoc.utmStats || {})
      .map(([source, v]) => ({
        source,
        matches: Number(v.matches || 0),
        events: Number(v.events || 0)
      }))
      .sort((a, b) => b.matches + b.events - (a.matches + a.events))
      .slice(0, 12);

    const ev = allDoc.events || {};
    const funnel = {
      lobby_view: Number(ev.lobby_view || 0),
      queue_join: Number(ev.queue_join || 0),
      queue_cancel: Number(ev.queue_cancel || 0),
      guide_open: Number(ev.guide_open || 0),
      share_open: Number(ev.share_open || 0),
      share_native: Number(ev.share_native || 0),
      share_download_png: Number(ev.share_download_png || 0),
      share_copy_link: Number(ev.share_copy_link || 0),
      share_include_bot: Number(ev.share_include_bot || 0),
      guest_to_ranked: Number(ev.guest_to_ranked || 0),
      lab_started: Number(ev.lab_started || 0),
      lab_completed: Number(ev.lab_completed || 0),
      result_rendered: Number(ev.result_rendered || 0),
      result_render_failed: Number(ev.result_render_failed || 0),
      result_retry: Number(ev.result_retry || 0)
    };

    const turingByBot = Object.entries(turingBotMap)
      .map(([id, s]) => ({
        id,
        total: s.total,
        guessedHumanPct: pctOf(s.guessedHuman, s.total, 1),
        accuracyPct: pctOf(s.correct, s.total, 1),
        avgDecisionMs: avgOf(s.msSum, s.msCount)
      }))
      .sort((a, b) => b.total - a.total);

    const attributionBias = {
      oppCoopWhenGuessedHumanPct: pctOf(biasHumanOppCoops, biasHumanOppMoves, 1),
      guessedHumanN: biasHumanN,
      oppCoopWhenGuessedBotPct: pctOf(biasBotOppCoops, biasBotOppMoves, 1),
      guessedBotN: biasBotN
    };

    const archetypes = {};
    for (const p of playersSnap.docs) {
      const a = p.data().archetype || 'undefined';
      archetypes[a] = (archetypes[a] || 0) + 1;
    }

    res.json({
      generatedAt: new Date().toISOString(),
      live: { activeMatches: matches.size, queuedClients: queue.length, connectedSockets: clients.size },
      totals: {
        matches: Number(allDoc.matches || matchesSnap.size),
        rounds: Number(allDoc.totalRounds || 0),
        registeredPlayers: playersSnap.size,
        qualifiedPatterns: ghostsSnap.docs.filter((d) => isQualifiedRankedPattern(d.data())).length,
        avgRoundsPerMatch: matchesSnap.size > 0
          ? Number(
              (
                matchesSnap.docs.reduce((s, d) => s + Number(d.data().roundsCount || 0), 0) /
                matchesSnap.size
              ).toFixed(2)
            )
          : 0,
        coopPct: pctOf(totalHumanCoops, totalMoves, 1),
        r1CoopPct: pctOf(r1C, r1T, 1),
        retaliatePct: pctOf(retC, retT, 1),
        forgivePct: pctOf(fgC, fgT, 1),
        turingTotal: turT,
        turingCorrect: turC,
        turingUnknownTotal: Number(allDoc.turingUnknownTotal || 0),
        turingAccuracyPct: pctOf(turC, turT, 1),
        coopDecisionMs: coopMs,
        betrayDecisionMs: betrayMs,
        r1DecisionMs,
        afterBetrayedMs,
        afterCoopMs,
        avgTuringDecisionMs,
        avgDurationSec,
        socialEfficiencyPct,
        avgScoreGap,
        avgMaxBBStreak,
        avgForgiveLatency,
        probeRatePct,
        impulsivePct,
        deliberativePct
      },
      markov,
      carryover,
      byCountry,
      byRegion,
      byLocalHour,
      byDevice,
      byOs,
      referrers,
      utmSources,
      funnel,
      turingByBot,
      attributionBias,
      roundBuckets: Object.entries(bucketCounts).map(([bucket, v]) => ({
        bucket,
        total: v.t,
        coopPct: v.t > 0 ? Math.round((v.c / v.t) * 100) : 0
      })),
      endReasons,
      locales,
      opponentKinds,
      botStats: Object.entries(botStats).map(([id, s]) => ({
        id,
        matches: s.matches,
        avgPlayerPtsPerRd: s.roundsSum > 0 ? Number((s.playerScoreSum / s.roundsSum).toFixed(2)) : 0,
        avgOppPtsPerRd: s.roundsSum > 0 ? Number((s.oppScoreSum / s.roundsSum).toFixed(2)) : 0
      })),
      archetypes,
      daily
    });
  } catch (err) {
    console.error('Admin overview error:', err.message);
    res.status(500).json({ error: 'Failed to load admin overview' });
  }
});

// Private Owner Interactive Query Builder (in-memory filter over latest 400 matches — no composite index needed)
app.get('/api/admin/analytics/query', adminLimiter, requireAdmin, async (req, res) => {
  try {
    const days = Math.min(365, Math.max(0, Number(req.query.days || 0)));
    const opponentKind = String(req.query.opponentKind || 'all');
    const botIdFilter = String(req.query.botId || 'all');
    const locale = String(req.query.locale || 'all');
    const countryFilter = String(req.query.country || 'all').toUpperCase();
    const deviceFilter = String(req.query.deviceType || 'all');
    const timeBucketFilter = String(req.query.timeBucket || 'all');
    const endReason = String(req.query.endReason || 'all');
    const minRounds = Math.max(0, Number(req.query.minRounds || 0));
    const maxRounds = req.query.maxRounds ? Math.max(0, Number(req.query.maxRounds)) : Infinity;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));

    const cutoffMs = days > 0 ? Date.now() - days * 86_400_000 : 0;
    const snap = await db.collection('matches').orderBy('finishedAt', 'desc').limit(400).get();

    const filtered = [];
    let sumRounds = 0;
    let humanCoops = 0;
    let humanMoves = 0;
    let p1ScoreSum = 0;
    let p2ScoreSum = 0;

    for (const doc of snap.docs) {
      const m = doc.data();
      if (cutoffMs && Date.parse(m.finishedAt || '') < cutoffMs) continue;
      if (opponentKind !== 'all' && m.p1OpponentKind !== opponentKind && m.p2OpponentKind !== opponentKind) continue;
      const rowBotId = m.turingReveals?.slot0?.opponentId || m.p1OpponentKind;
      if (botIdFilter !== 'all' && rowBotId !== botIdFilter) continue;
      if (locale !== 'all' && !(m.locales || []).includes(locale)) continue;
      if (endReason !== 'all' && m.endReason !== endReason) continue;

      const ctx1 = m.p1Context || null;
      const ctx2 = m.p2Context || null;
      if (countryFilter !== 'ALL' && ctx1?.country !== countryFilter && ctx2?.country !== countryFilter) continue;
      if (deviceFilter !== 'all' && ctx1?.deviceType !== deviceFilter && ctx2?.deviceType !== deviceFilter) continue;
      if (timeBucketFilter !== 'all' && ctx1?.timeBucket !== timeBucketFilter && ctx2?.timeBucket !== timeBucketFilter) continue;

      const rc = Number(m.roundsCount || 0);
      if (rc < minRounds || rc > maxRounds) continue;

      sumRounds += rc;
      p1ScoreSum += Number(m.p1Score || 0);
      p2ScoreSum += Number(m.p2Score || 0);
      for (const h of m.history || []) {
        if (!m.p1IsBot) {
          humanMoves++;
          if (h.p1 === 'C') humanCoops++;
        }
        if (!m.p2IsBot) {
          humanMoves++;
          if (h.p2 === 'C') humanCoops++;
        }
      }

      const slot0Rev = m.turingReveals?.slot0;
      const turingGuess =
        typeof slot0Rev?.guessHuman === 'boolean' ? (slot0Rev.guessHuman ? 'human' : 'bot') : null;
      const turingCorrect = typeof slot0Rev?.correct === 'boolean' ? slot0Rev.correct : null;

      filtered.push({
        schemaVersion: m.schemaVersion || 1,
        mode: m.mode || 'ranked',
        isQa: Boolean(m.isQa),
        matchId: m.matchId,
        finishedAt: m.finishedAt,
        roundsCount: rc,
        endReason: m.endReason,
        p1Id: m.p1Uid || null,
        p2Id: m.p2Uid || null,
        p1Handle: m.p1Handle,
        p2Handle: m.p2Handle,
        p1Score: m.p1Score,
        p2Score: m.p2Score,
        p1Source: m.p1Source || (m.p1IsBot ? 'internal_bot' : 'external_client'),
        p2Source: m.p2Source || (m.p2IsBot ? 'internal_bot' : 'external_client'),
        p1BotId: m.p1BotId ?? null,
        p2BotId: m.p2BotId ?? null,
        opponentKind: m.p1OpponentKind,
        botId: rowBotId || null,
        locales: m.locales || [],
        p1Country: ctx1?.country || null,
        p2Country: ctx2?.country || null,
        p1Device: ctx1?.deviceType || null,
        p2Device: ctx2?.deviceType || null,
        p1LocalHour: typeof ctx1?.localHour === 'number' ? ctx1.localHour : null,
        p2LocalHour: typeof ctx2?.localHour === 'number' ? ctx2.localHour : null,
        durationSec: typeof m.durationMs === 'number' ? Number((m.durationMs / 1000).toFixed(1)) : null,
        socialEfficiencyPct: typeof m.socialEfficiencyPct === 'number' ? m.socialEfficiencyPct : null,
        turingGuess,
        turingCorrect,
        movesCompact: (m.history || []).map((h) => `${h.p1}${h.p2}`).join(' ')
      });
    }

    const rows = filtered.slice(0, limit);
    res.json({
      totalMatched: filtered.length,
      rowsReturned: rows.length,
      summary: {
        avgRounds: filtered.length > 0 ? Number((sumRounds / filtered.length).toFixed(2)) : 0,
        coopPct: humanMoves > 0 ? Number(((humanCoops / humanMoves) * 100).toFixed(1)) : 0,
        avgP1PtsPerRd: sumRounds > 0 ? Number((p1ScoreSum / sumRounds).toFixed(2)) : 0,
        avgP2PtsPerRd: sumRounds > 0 ? Number((p2ScoreSum / sumRounds).toFixed(2)) : 0
      },
      rows
    });
  } catch (err) {
    console.error('Admin query error:', err.message);
    res.status(500).json({ error: 'Failed to execute query' });
  }
});

/* ============================================================================
   ADMIN READ-ONLY IN-MEMORY SQLITE ANALYTICS ENGINE (node:sqlite)
   ============================================================================ */
const SQL_MAX_LEN = 8000;
const SQL_MAX_ROWS = 1000;
const SQL_CACHE_TTL_MS = 30_000;
const SQL_IDLE_CLOSE_MS = 180_000;
const SQL_FORBIDDEN_RE =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|REPLACE|BEGIN|COMMIT|ROLLBACK)\b/i;

const sqlCache = {
  db: null,
  builtAtMs: 0,
  snapshotAt: null,
  schema: [],
  timer: null
};

function stripSqlCommentsAndStrings(sql) {
  let out = '';
  let i = 0;
  let inSingle = false;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inSingle) {
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      out += " '' ";
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function validateReadOnlySql(rawSql) {
  if (typeof rawSql !== 'string') return { ok: false, error: 'Consulta SQL inválida.' };
  if (rawSql.length > SQL_MAX_LEN) return { ok: false, error: `Consulta excede ${SQL_MAX_LEN} caracteres.` };

  // Strip comments & single optional trailing semicolon on raw query for execution
  let cleanedForCheck = stripSqlCommentsAndStrings(rawSql).trim();
  if (!cleanedForCheck) return { ok: false, error: 'Digite uma consulta SELECT ou WITH.' };

  if (cleanedForCheck.endsWith(';')) {
    cleanedForCheck = cleanedForCheck.slice(0, -1).trim();
  }
  if (cleanedForCheck.includes(';')) {
    return { ok: false, error: 'Apenas uma consulta por vez é permitida (sem múltiplos comandos ";").' };
  }
  if (!/^(SELECT|WITH)\b/i.test(cleanedForCheck)) {
    return { ok: false, error: 'Apenas consultas read-only começando com SELECT ou WITH são permitidas.' };
  }
  const forbidden = cleanedForCheck.match(SQL_FORBIDDEN_RE);
  if (forbidden) {
    return { ok: false, error: `Comando não permitido em modo read-only: ${forbidden[0].toUpperCase()}` };
  }

  let execSql = rawSql.trim();
  if (execSql.endsWith(';')) execSql = execSql.slice(0, -1).trim();
  return { ok: true, sql: execSql };
}

function closeSqlCache() {
  if (sqlCache.timer) {
    clearTimeout(sqlCache.timer);
    sqlCache.timer = null;
  }
  if (sqlCache.db) {
    try {
      sqlCache.db.close();
    } catch {
      // ignore close errors
    }
    sqlCache.db = null;
  }
  sqlCache.builtAtMs = 0;
  sqlCache.snapshotAt = null;
  sqlCache.schema = [];
}

function scheduleSqlIdleClose() {
  if (sqlCache.timer) clearTimeout(sqlCache.timer);
  sqlCache.timer = setTimeout(() => {
    closeSqlCache();
  }, SQL_IDLE_CLOSE_MS);
  sqlCache.timer.unref?.();
}

async function getOrBuildSqlSnapshot(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && sqlCache.db && now - sqlCache.builtAtMs < SQL_CACHE_TTL_MS) {
    scheduleSqlIdleClose();
    return sqlCache;
  }

  const { DatabaseSync } = await import('node:sqlite');
  const [matchesSnap, playersSnap, analyticsSnap] = await Promise.all([
    db.collection('matches').orderBy('finishedAt', 'desc').limit(1000).get(),
    db.collection('players').orderBy('rankedAvg', 'desc').limit(500).get(),
    db.collection('analytics').get()
  ]);

  const sqliteDb = new DatabaseSync(':memory:');
  sqliteDb.exec(`
    CREATE TABLE matches (
      match_id TEXT PRIMARY KEY,
      finished_at TEXT,
      started_at TEXT,
      date TEXT,
      mode TEXT,
      schema_version INTEGER,
      is_qa INTEGER,
      rounds_count INTEGER,
      end_reason TEXT,
      duration_sec REAL,
      avg_round_ms REAL,
      social_efficiency_pct REAL,
      score_gap INTEGER,
      p1_id TEXT,
      p2_id TEXT,
      p1_handle TEXT,
      p2_handle TEXT,
      p1_score INTEGER,
      p2_score INTEGER,
      p1_avg REAL,
      p2_avg REAL,
      p1_is_bot INTEGER,
      p2_is_bot INTEGER,
      p1_source TEXT,
      p2_source TEXT,
      p1_bot_id TEXT,
      p2_bot_id TEXT,
      p1_opponent_kind TEXT,
      p2_opponent_kind TEXT,
      p1_locale TEXT,
      p2_locale TEXT,
      p1_country TEXT,
      p2_country TEXT,
      p1_device TEXT,
      p2_device TEXT,
      p1_local_hour INTEGER,
      p2_local_hour INTEGER,
      p1_time_bucket TEXT,
      p2_time_bucket TEXT,
      p1_referrer TEXT,
      p1_utm_source TEXT,
      turing_guess TEXT,
      turing_correct INTEGER,
      turing_verifiable INTEGER,
      turing_decision_ms INTEGER,
      p1_coop_rate REAL,
      p2_coop_rate REAL,
      p1_auto_timeouts INTEGER,
      p2_auto_timeouts INTEGER,
      moves_compact TEXT,
      p1_region TEXT,
      p2_region TEXT,
      p1_os TEXT,
      p2_os TEXT,
      p1_browser TEXT,
      p2_browser TEXT,
      p1_input TEXT,
      p2_input TEXT,
      p1_day_of_week INTEGER,
      p2_day_of_week INTEGER,
      p1_matches_in_session INTEGER,
      p1_prev_betrayed INTEGER,
      queue_wait_ms INTEGER,
      p1_archetype TEXT,
      p2_archetype TEXT,
      p1_utc_hour INTEGER,
      p1_landing_path TEXT
    );

    CREATE TABLE rounds (
      match_id TEXT,
      round_num INTEGER,
      p1_move TEXT,
      p2_move TEXT,
      outcome TEXT,
      p1_pts INTEGER,
      p2_pts INTEGER,
      p1_decision_ms INTEGER,
      p2_decision_ms INTEGER,
      p1_decision_kind TEXT,
      p2_decision_kind TEXT,
      prev_outcome TEXT
    );

    CREATE TABLE players (
      uid TEXT PRIMARY KEY,
      handle TEXT,
      locale TEXT,
      ranked_matches INTEGER,
      ranked_rounds INTEGER,
      ranked_coins INTEGER,
      ranked_avg REAL,
      bayesian_score REAL,
      coop_rate REAL,
      r1_coop_rate REAL,
      retaliate_rate REAL,
      forgive_rate REAL,
      turing_correct INTEGER,
      turing_total INTEGER,
      coop_ms REAL,
      betray_ms REAL
    );

    CREATE TABLE daily_stats (
      date TEXT PRIMARY KEY,
      matches INTEGER,
      rounds INTEGER,
      coops INTEGER,
      betrays INTEGER,
      coop_pct REAL,
      turing_total INTEGER,
      turing_correct INTEGER,
      turing_unknown INTEGER
    );

    CREATE TABLE events (
      event_name TEXT PRIMARY KEY,
      total_count INTEGER
    );
  `);

  const insMatch = sqliteDb.prepare(`
    INSERT OR REPLACE INTO matches VALUES (
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?,?,?,?,
      ?,?,?,?,?,?,?
    )
  `);
  const insRound = sqliteDb.prepare(`
    INSERT INTO rounds VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  const insPlayer = sqliteDb.prepare(`
    INSERT OR REPLACE INTO players VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  const insDaily = sqliteDb.prepare(`
    INSERT OR REPLACE INTO daily_stats VALUES (?,?,?,?,?,?,?,?,?)
  `);
  const insEvent = sqliteDb.prepare(`
    INSERT OR REPLACE INTO events VALUES (?,?)
  `);

  for (const doc of matchesSnap.docs) {
    const m = doc.data();
    const rc = Number(m.roundsCount || 0);
    const hist = Array.isArray(m.history) ? m.history : [];
    const c1 = m.p1Context || null;
    const c2 = m.p2Context || null;
    const rev0 = m.turingReveals?.slot0 || null;
    const p1Coops = hist.filter((h) => h.p1 === 'C').length;
    const p2Coops = hist.filter((h) => h.p2 === 'C').length;
    const p1Auto = hist.filter((h) => h.p1DecisionKind === 'auto_timeout').length;
    const p2Auto = hist.filter((h) => h.p2DecisionKind === 'auto_timeout').length;
    const finishedAt = typeof m.finishedAt === 'string' ? m.finishedAt : null;

    insMatch.run(
      String(m.matchId || doc.id),
      finishedAt,
      typeof m.startedAt === 'string' ? m.startedAt : null,
      finishedAt ? finishedAt.slice(0, 10) : null,
      String(m.mode || 'ranked'),
      Number(m.schemaVersion || 1),
      m.isQa ? 1 : 0,
      rc,
      String(m.endReason || 'unknown'),
      typeof m.durationMs === 'number' ? Number((m.durationMs / 1000).toFixed(1)) : null,
      typeof m.avgRoundMs === 'number' ? m.avgRoundMs : null,
      typeof m.socialEfficiencyPct === 'number' ? m.socialEfficiencyPct : null,
      typeof m.scoreGap === 'number' ? m.scoreGap : null,
      m.p1Uid || null,
      m.p2Uid || null,
      m.p1Handle || null,
      m.p2Handle || null,
      Number(m.p1Score || 0),
      Number(m.p2Score || 0),
      rc > 0 ? Number((Number(m.p1Score || 0) / rc).toFixed(3)) : null,
      rc > 0 ? Number((Number(m.p2Score || 0) / rc).toFixed(3)) : null,
      m.p1IsBot ? 1 : 0,
      m.p2IsBot ? 1 : 0,
      m.p1Source || (m.p1IsBot ? 'internal_bot' : 'external_client'),
      m.p2Source || (m.p2IsBot ? 'internal_bot' : 'external_client'),
      m.p1BotId ?? null,
      m.p2BotId ?? null,
      m.p1OpponentKind || null,
      m.p2OpponentKind || null,
      Array.isArray(m.locales) ? m.locales[0] || null : null,
      Array.isArray(m.locales) ? m.locales[1] || null : null,
      c1?.country || null,
      c2?.country || null,
      c1?.deviceType || null,
      c2?.deviceType || null,
      typeof c1?.localHour === 'number' ? c1.localHour : null,
      typeof c2?.localHour === 'number' ? c2.localHour : null,
      c1?.timeBucket || null,
      c2?.timeBucket || null,
      c1?.referrerDomain || null,
      c1?.utmSource || null,
      typeof rev0?.guessHuman === 'boolean' ? (rev0.guessHuman ? 'human' : 'bot') : null,
      typeof rev0?.correct === 'boolean' ? (rev0.correct ? 1 : 0) : null,
      typeof rev0?.verifiable === 'boolean' ? (rev0.verifiable ? 1 : 0) : null,
      typeof rev0?.decisionMs === 'number' ? rev0.decisionMs : null,
      hist.length > 0 ? Number((p1Coops / hist.length).toFixed(4)) : null,
      hist.length > 0 ? Number((p2Coops / hist.length).toFixed(4)) : null,
      p1Auto,
      p2Auto,
      hist.map((h) => `${h.p1}${h.p2}`).join(' '),
      c1?.region || null,
      c2?.region || null,
      c1?.osFamily || null,
      c2?.osFamily || null,
      c1?.browserFamily || null,
      c2?.browserFamily || null,
      c1?.inputType || null,
      c2?.inputType || null,
      typeof c1?.dayOfWeek === 'number' ? c1.dayOfWeek : null,
      typeof c2?.dayOfWeek === 'number' ? c2.dayOfWeek : null,
      typeof c1?.matchesInSession === 'number' ? c1.matchesInSession : null,
      typeof c1?.prevMatchBetrayed === 'boolean' ? (c1.prevMatchBetrayed ? 1 : 0) : null,
      typeof m.queueWaitMs === 'number' ? m.queueWaitMs : null,
      m.p1Archetype || null,
      m.p2Archetype || null,
      typeof c1?.utcHour === 'number' ? c1.utcHour : (typeof m.startedAt === 'string' ? new Date(m.startedAt).getUTCHours() : null),
      c1?.landingPath || null
    );

    let prevOutcome = null;
    for (let idx = 0; idx < hist.length; idx++) {
      const h = hist[idx];
      const outcome = `${h.p1}${h.p2}`;
      insRound.run(
        String(m.matchId || doc.id),
        Number(h.round || idx + 1),
        h.p1 || null,
        h.p2 || null,
        outcome,
        Number(h.p1Pts || 0),
        Number(h.p2Pts || 0),
        typeof h.p1DecisionMs === 'number' ? h.p1DecisionMs : null,
        typeof h.p2DecisionMs === 'number' ? h.p2DecisionMs : null,
        h.p1DecisionKind || 'manual',
        h.p2DecisionKind || 'manual',
        prevOutcome
      );
      prevOutcome = outcome;
    }
  }

  for (const doc of playersSnap.docs) {
    const p = doc.data();
    const totalMoves = Number(p.coops || 0) + Number(p.betrays || 0);
    const rankedCoins = Number(p.rankedCoins || 0);
    const rankedRounds = Number(p.rankedRounds || 0);
    insPlayer.run(
      String(p.uid || doc.id),
      p.handle || null,
      p.locale || null,
      Number(p.rankedMatches || 0),
      rankedRounds,
      rankedCoins,
      rankedRounds > 0 ? Number((rankedCoins / rankedRounds).toFixed(3)) : 0,
      Number(computeBayesianRankScore(rankedCoins, rankedRounds).toFixed(3)),
      totalMoves > 0 ? Number((Number(p.coops || 0) / totalMoves).toFixed(4)) : null,
      Number(p.r1Total || 0) > 0 ? Number((Number(p.r1Coops || 0) / Number(p.r1Total)).toFixed(4)) : null,
      Number(p.retaliateOpp || 0) > 0 ? Number((Number(p.retaliateCount || 0) / Number(p.retaliateOpp)).toFixed(4)) : null,
      Number(p.forgiveOpp || 0) > 0 ? Number((Number(p.forgiveCount || 0) / Number(p.forgiveOpp)).toFixed(4)) : null,
      Number(p.turingCorrect || 0),
      Number(p.turingTotal || 0),
      Number(p.coopDecisionCount || 0) > 0 ? Number((Number(p.coopDecisionMsSum || 0) / Number(p.coopDecisionCount)).toFixed(1)) : null,
      Number(p.betrayDecisionCount || 0) > 0 ? Number((Number(p.betrayDecisionMsSum || 0) / Number(p.betrayDecisionCount)).toFixed(1)) : null
    );
  }

  const dailyDocs = [];
  let allDoc = null;
  for (const doc of analyticsSnap.docs) {
    if (doc.id === 'all') {
      allDoc = doc.data();
    } else if (doc.id.startsWith('daily_')) {
      dailyDocs.push({ date: doc.id.slice(6), data: doc.data() });
    }
  }
  dailyDocs.sort((a, b) => b.date.localeCompare(a.date));
  for (const item of dailyDocs.slice(0, 60)) {
    const d = item.data;
    const coops = Number(d.coopMoves ?? d.humanCoops ?? 0);
    const betrays = Number(d.betrayMoves ?? d.humanBetrays ?? 0);
    const tot = coops + betrays;
    insDaily.run(
      item.date,
      Number(d.matches || 0),
      Number(d.totalRounds || 0),
      coops,
      betrays,
      tot > 0 ? Number(((coops / tot) * 100).toFixed(1)) : null,
      Number(d.turingTotal || 0),
      Number(d.turingCorrect || 0),
      Number(d.turingUnknownTotal || 0)
    );
  }

  if (allDoc && allDoc.events && typeof allDoc.events === 'object') {
    for (const [k, v] of Object.entries(allDoc.events)) {
      insEvent.run(String(k), Number(v || 0));
    }
  }

  const tableNames = ['matches', 'rounds', 'players', 'daily_stats', 'events'];
  const schema = tableNames.map((name) => {
    const cols = sqliteDb.prepare(`PRAGMA table_info(${name})`).all().map((c) => ({
      name: String(c.name),
      type: String(c.type || 'TEXT')
    }));
    const countRow = sqliteDb.prepare(`SELECT COUNT(*) AS cnt FROM ${name}`).get();
    return {
      name,
      rowCount: Number(countRow?.cnt || 0),
      columns: cols
    };
  });

  // Lock DB strictly read-only after populating snapshot
  sqliteDb.exec('PRAGMA query_only = ON;');

  closeSqlCache();
  sqlCache.db = sqliteDb;
  sqlCache.builtAtMs = Date.now();
  sqlCache.snapshotAt = new Date(sqlCache.builtAtMs).toISOString();
  sqlCache.schema = schema;
  scheduleSqlIdleClose();
  return sqlCache;
}

const sqlQueryBodySchema = z.object({
  sql: z.string().min(1).max(SQL_MAX_LEN),
  refresh: z.boolean().optional()
});

app.get('/api/admin/analytics/sql/schema', adminLimiter, requireAdmin, async (req, res) => {
  try {
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const cache = await getOrBuildSqlSnapshot(refresh);
    res.json({ tables: cache.schema, snapshotAt: cache.snapshotAt });
  } catch (err) {
    console.error('SQL schema error:', err.message);
    res.status(500).json({ error: 'Failed to build SQL schema snapshot' });
  }
});

app.post('/api/admin/analytics/sql', adminLimiter, requireAdmin, async (req, res) => {
  const parsed = sqlQueryBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid SQL request payload.' });
  }
  const check = validateReadOnlySql(parsed.data.sql);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }
  try {
    const cache = await getOrBuildSqlSnapshot(!!parsed.data.refresh);
    const t0 = performance.now();
    const stmt = cache.db.prepare(check.sql);
    const rawRows = stmt.all();
    const executionMs = Number((performance.now() - t0).toFixed(2));
    const truncated = rawRows.length > SQL_MAX_ROWS;
    const sliced = truncated ? rawRows.slice(0, SQL_MAX_ROWS) : rawRows;
    const plainRows = sliced.map((r) => ({ ...r }));
    const columns =
      plainRows.length > 0
        ? Object.keys(plainRows[0])
        : typeof stmt.columns === 'function'
          ? stmt.columns().map((c) => c.name)
          : [];
    res.json({
      columns,
      rows: plainRows,
      rowCount: plainRows.length,
      truncated,
      executionMs,
      snapshotAt: cache.snapshotAt
    });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'SQL execution error' });
  }
});

// Keep legacy analytics summary route locked down or minimal
app.get('/api/analytics', adminLimiter, requireAdmin, async (req, res) => {
  const period = ['today', '7d', 'all'].includes(req.query.period) ? req.query.period : 'all';
  try {
    let rawDocs = [];
    if (period === 'all') {
      const snap = await db.collection('analytics').doc('all').get();
      if (snap.exists) rawDocs.push(snap.data());
    } else if (period === 'today') {
      const snap = await db.collection('analytics').doc(todayKey()).get();
      if (snap.exists) rawDocs.push(snap.data());
    } else {
      const refs = last7DayKeys().map((k) => db.collection('analytics').doc(k));
      const snaps = await db.getAll(...refs);
      rawDocs = snaps.filter((s) => s.exists).map((s) => s.data());
    }
    res.json({ period, docs: rawDocs });
  } catch (err) {
    console.error('Analytics fetch error:', err.message);
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

app.get('/api/profile', requireAuth, async (req, res) => {
  try {
    const snap = await db.collection('players').doc(req.user.uid).get();
    res.json({ profile: snap.exists ? snap.data() : null });
  } catch (err) {
    console.error('Profile fetch error:', err.message);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

app.get('/api/handles/check', handleCheckLimiter, async (req, res) => {
  const raw = sanitizeHandle(req.query.handle);
  if (!isValidHandleFormat(raw)) return res.json({ available: false, reason: 'invalid' });
  if (RESERVED_HANDLES.has(raw)) return res.json({ available: false, reason: 'reserved' });
  try {
    const snap = await db.collection('handles').doc(raw).get();
    res.json({ available: !snap.exists, handle: raw });
  } catch (err) {
    console.error('Handle check error:', err.message);
    res.status(500).json({ available: false, reason: 'error' });
  }
});

const claimHandleSchema = z.object({
  handle: z.string().min(3).max(16),
  locale: z.enum(['en', 'pt', 'es', 'fr', 'de', 'ja', 'ko', 'zh']).optional()
});

app.post('/api/profile/claim-handle', profileWriteLimiter, requireAuth, async (req, res) => {
  const parsed = claimHandleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payload' });
  const handle = sanitizeHandle(parsed.data.handle);
  if (!isValidHandleFormat(handle) || RESERVED_HANDLES.has(handle)) {
    return res.status(400).json({ error: 'Invalid or reserved handle' });
  }

  const uid = req.user.uid;
  const nowIso = new Date().toISOString();
  const handleRef = db.collection('handles').doc(handle);
  const playerRef = db.collection('players').doc(uid);

  try {
    const profile = await db.runTransaction(async (tx) => {
      const existingPlayer = await tx.get(playerRef);
      if (existingPlayer.exists) return existingPlayer.data();
      const existingHandle = await tx.get(handleRef);
      if (existingHandle.exists && existingHandle.data()?.uid !== uid) {
        throw new Error('HANDLE_TAKEN');
      }

      const prof = computeMetricsProfile({
        coops: 0,
        betrays: 0,
        r1Coops: 0,
        r1Total: 0,
        retaliateCount: 0,
        retaliateOpp: 0,
        forgiveCount: 0,
        forgiveOpp: 0,
        lateBetrays: 0,
        lateTotal: 0
      });

      const docData = {
        uid,
        handle,
        handleLower: handle,
        locale: parsed.data.locale || 'en',
        rankedCoins: 0,
        rankedRounds: 0,
        rankedMatches: 0,
        rankedAvg: 0,
        rankScore: computeBayesianRankScore(0, 0),
        totalMatches: 0,
        totalRounds: 0,
        coops: 0,
        betrays: 0,
        r1Coops: 0,
        r1Total: 0,
        retaliateCount: 0,
        retaliateOpp: 0,
        forgiveCount: 0,
        forgiveOpp: 0,
        lateBetrays: 0,
        lateTotal: 0,
        turingCorrect: 0,
        turingTotal: 0,
        archetype: prof.archetype,
        coopDecisionMsSum: 0,
        coopDecisionCount: 0,
        betrayDecisionMsSum: 0,
        betrayDecisionCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      tx.set(handleRef, { uid, handle, createdAt: nowIso });
      tx.set(playerRef, docData);

      return docData;
    });

    res.json({ profile });
  } catch (err) {
    if (err.message === 'HANDLE_TAKEN') return res.status(409).json({ error: 'HANDLE_TAKEN' });
    console.error('Claim handle error:', err.message);
    res.status(500).json({ error: 'Failed to claim handle' });
  }
});

// Right to erasure: delete user's player profile, handle reservation, and anonymous pattern
app.delete('/api/profile', profileWriteLimiter, requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const playerRef = db.collection('players').doc(uid);
  const patternRef = db.collection('ghosts').doc(uid);
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(playerRef);
      const handle = snap.exists ? snap.data()?.handle : null;
      tx.delete(playerRef);
      tx.delete(patternRef);
      if (handle) {
        tx.delete(db.collection('handles').doc(handle));
      }
    });
    rankedPatternCache.fetchedAt = 0;
    res.json({ ok: true });
  } catch (err) {
    console.error('Profile delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete profile' });
  }
});

app.post('/api/match/:matchId/turing', turingLimiter, async (req, res) => {
  const { matchId } = req.params;
  if (!matchId || matchId.length > 100) return res.status(400).json({ error: 'Invalid matchId' });
  const guessHuman = Boolean(req.body?.guessHuman);
  const rawMs = Number(req.body?.decisionMs);
  const decisionMs = Number.isFinite(rawMs) && rawMs >= 0 ? Math.min(300_000, Math.round(rawMs)) : 0;
  const decoded = await verifyBearerToken(req.headers.authorization);
  const inc = (n) => FieldValue.increment(n);

  const recordTuringStats = (verifiable, correct) => {
    const updates = {
      turingDecisionMsSum: inc(decisionMs),
      turingDecisionCount: inc(decisionMs > 0 ? 1 : 0),
      updatedAt: new Date().toISOString()
    };
    if (verifiable) {
      updates.turingTotal = inc(1);
      updates.turingCorrect = inc(correct ? 1 : 0);
    } else {
      updates.turingUnknownTotal = inc(1);
    }
    const batch = db.batch();
    batch.set(db.collection('analytics').doc('all'), { periodKey: 'all', ...updates }, { merge: true });
    batch.set(db.collection('analytics').doc(todayKey()), { periodKey: todayKey(), ...updates }, { merge: true });
    batch.commit().catch(() => {});

    if (decoded && verifiable) {
      db.collection('players')
        .doc(decoded.uid)
        .update({ turingTotal: inc(1), turingCorrect: inc(correct ? 1 : 0) })
        .catch(() => {});
    }
  };

  // Fast path: in-memory map
  const entry = pendingTuringReveals.get(matchId);
  if (entry) {
    const slot = (decoded && entry.slots.find((s) => s.uid === decoded.uid)) || entry.slots[0];
    if (slot) {
      const verifiable = Boolean(slot.reveal.verifiable);
      const correct = verifiable ? guessHuman === Boolean(slot.reveal.isHumanLike) : null;
      if (!slot.guessed) {
        slot.guessed = true;
        recordTuringStats(verifiable, correct);
        const slotKey = slot.slotKey || 'slot0';
        Promise.resolve(entry.persistPromise)
          .then(() =>
            db.collection('matches').doc(matchId).set(
              {
                turingReveals: {
                  [slotKey]: { guessed: true, guessHuman, verifiable, correct, decisionMs }
                }
              },
              { merge: true }
            )
          )
          .catch(() => {});
      }
      return res.json({
        verifiable,
        correct,
        kind: slot.reveal.kind,
        opponentId: verifiable ? slot.reveal.opponentId : null
      });
    }
  }

  // Durable fallback: read persisted reveal from Firestore (survives deploys/restarts!)
  try {
    const matchRef = db.collection('matches').doc(matchId);
    let result = null;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(matchRef);
      if (!snap.exists) return;
      const data = snap.data() || {};
      const reveals = data.turingReveals || {};
      let slotKey = 'slot0';
      let slotData = reveals.slot0;
      if (decoded && reveals.slot1?.uid === decoded.uid) {
        slotKey = 'slot1';
        slotData = reveals.slot1;
      }
      if (!slotData) {
        const kind = data.p1OpponentKind || 'external_unverified';
        const isKnownBot = kind === 'internal_bot' || kind === 'ranked_pattern' || kind === 'bot';
        slotData = {
          verifiable: isKnownBot,
          isHumanLike: isKnownBot ? false : null,
          kind: kind === 'real_human' ? 'external_unverified' : kind,
          opponentId: isKnownBot ? (kind === 'ranked_pattern' ? 'ranked_pattern' : 'internal_bot') : null,
          guessed: false
        };
      }
      const verifiable =
        typeof slotData.verifiable === 'boolean'
          ? slotData.verifiable
          : slotData.kind === 'internal_bot' || slotData.kind === 'ranked_pattern' || slotData.kind === 'bot';
      const correct = verifiable ? guessHuman === Boolean(slotData.isHumanLike) : null;
      const shouldCount = !slotData.guessed;
      if (shouldCount && reveals[slotKey]) {
        tx.update(matchRef, {
          [`turingReveals.${slotKey}.guessed`]: true,
          [`turingReveals.${slotKey}.guessHuman`]: guessHuman,
          [`turingReveals.${slotKey}.verifiable`]: verifiable,
          [`turingReveals.${slotKey}.correct`]: correct,
          [`turingReveals.${slotKey}.decisionMs`]: decisionMs
        });
      }
      result = {
        verifiable,
        correct,
        kind: slotData.kind === 'real_human' ? 'external_unverified' : slotData.kind,
        opponentId: verifiable ? slotData.opponentId : null,
        shouldCount
      };
    });

    if (!result) return res.status(404).json({ error: 'Match not found' });
    if (result.shouldCount) recordTuringStats(result.verifiable, result.correct);
    return res.json({
      verifiable: result.verifiable,
      correct: result.correct,
      kind: result.kind,
      opponentId: result.opponentId
    });
  } catch (err) {
    console.error('Turing fallback error:', err.message);
    return res.status(500).json({ error: 'Failed to reveal opponent' });
  }
});

const labGuessSchema = z.object({
  guessedBotId: z.string().min(1).max(40)
});

app.post('/api/match/:matchId/lab-guess', turingLimiter, (req, res) => {
  const { matchId } = req.params;
  const parsed = labGuessSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid guessedBotId' });

  const entry = pendingLabGuesses.get(matchId);
  if (!entry) return res.status(404).json({ error: 'Match not found' });

  const { guessedBotId } = parsed.data;
  if (!entry.guessed) {
    entry.guessed = true;
    entry.guessedBotId = guessedBotId;
    entry.correct = guessedBotId === entry.actualBotId;

    const sess = labSessions.get(entry.labSessionId);
    if (sess) {
      const row = sess.completed.find((m) => m.matchId === matchId);
      if (row) {
        row.guessedBotId = entry.guessedBotId;
        row.guessCorrect = entry.correct;
      }
    }
  }

  return res.json({
    actualBotId: entry.actualBotId,
    guessedBotId: entry.guessedBotId,
    correct: entry.correct
  });
});

const telemetryEventSchema = z.object({
  event: ALLOWED_UI_EVENTS,
  utmSource: z.string().max(64).optional(),
  landingPath: z.string().max(64).optional(),
  referrerDomain: z.string().max(128).optional(),
  deviceType: z.string().max(32).optional()
});

async function handleUiEventPost(req, res) {
  const parsed = telemetryEventSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid event' });

  const ok = await recordUiEvent(parsed.data.event, {
    utmSource: parsed.data.utmSource,
    landingPath: parsed.data.landingPath,
    referrerDomain: parsed.data.referrerDomain
  });
  return res.json({ ok });
}

app.post('/api/events', telemetryLimiter, handleUiEventPost);
app.post('/api/telemetry/event', telemetryLimiter, handleUiEventPost);

/* ============================================================================
   STATIC FRONTEND & SPA FALLBACK
   ============================================================================ */
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  const baseHtmlPath = path.join(distDir, 'index.html');
  const localizedHtmlCache = new Map();
  const guideHtmlCache = new Map();
  let termsHtmlCache = null;
  if (fs.existsSync(baseHtmlPath)) {
    const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');
    for (const loc of ['en', 'pt', 'es', 'fr', 'de', 'ja', 'ko', 'zh']) {
      localizedHtmlCache.set(loc, renderLocalizedHtml(baseHtml, loc));
      guideHtmlCache.set(loc, renderGuideHtml(baseHtml, loc));
    }
    termsHtmlCache = renderTermsHtml(baseHtml);
  }

  const sendHtml = (res, html) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (html) return res.send(html);
    return res.sendFile(baseHtmlPath);
  };

  const sendLocalizedHtml = (res, locale) =>
    sendHtml(res, localizedHtmlCache.get(locale) || localizedHtmlCache.get('en'));
  const sendGuideHtml = (res, locale) =>
    sendHtml(res, guideHtmlCache.get(locale) || guideHtmlCache.get('en'));

  app.use(
    express.static(distDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (
          filePath.includes('/fonts/') ||
          filePath.endsWith('.woff2') ||
          filePath.includes('/assets/mascots/') ||
          filePath.includes('/assets/')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          filePath.endsWith('.png') ||
          filePath.endsWith('.webp') ||
          filePath.endsWith('.svg') ||
          filePath.endsWith('.ico')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=31536000');
        } else if (
          filePath.endsWith('llms.txt') ||
          filePath.endsWith('llms-full.txt') ||
          filePath.endsWith('robots.txt') ||
          filePath.endsWith('sitemap.xml') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      }
    })
  );

  app.get('/', (_req, res) => sendLocalizedHtml(res, 'en'));
  app.get(/^\/(pt|es|fr|de|ja|ko|zh)\/?$/, (req, res) => {
    const cleanPath = (req.path || '/').replace(/\/+$/, '').toLowerCase();
    const loc = PATH_TO_LOCALE[cleanPath] || 'en';
    return sendLocalizedHtml(res, loc);
  });
  app.get('/guide', (_req, res) => sendGuideHtml(res, 'en'));
  app.get(/^\/(pt|es|fr|de|ja|ko|zh)\/(guia|guide)\/?$/, (req, res) => {
    const cleanPath = (req.path || '/guide').replace(/\/+$/, '').toLowerCase();
    const loc = GUIDE_PATH_TO_LOCALE[cleanPath] || 'en';
    return sendGuideHtml(res, loc);
  });
  app.get(/^\/(terms|termos)\/?$/, (_req, res) => sendHtml(res, termsHtmlCache));

  app.get('/{*splat}', (req, res) => {
    const cleanPath = (req.path || '/').replace(/\/+$/, '').toLowerCase() || '/';
    const isIndexable =
      cleanPath === '/' ||
      cleanPath === '/terms' ||
      Boolean(PATH_TO_LOCALE[cleanPath]) ||
      Boolean(GUIDE_PATH_TO_LOCALE[cleanPath]);
    if (!isIndexable) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    if (GUIDE_PATH_TO_LOCALE[cleanPath]) {
      return sendGuideHtml(res, GUIDE_PATH_TO_LOCALE[cleanPath]);
    }
    if (cleanPath === '/terms' || cleanPath === '/termos') {
      return sendHtml(res, termsHtmlCache);
    }
    const loc = PATH_TO_LOCALE[cleanPath] || 'en';
    return sendLocalizedHtml(res, loc);
  });
}

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

server.listen(PORT, HOST, () => {
  console.log(`Prisoner's Dilemma Online server listening at http://${HOST}:${PORT}`);
});

function handleGracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received — draining queue (${matches.size} active matches)`);
  for (const id of [...queue]) removeFromQueue(id);
  wss.close();
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 8000).unref();
}

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
