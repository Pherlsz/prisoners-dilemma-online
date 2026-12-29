import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Loader2, Trash2 } from 'lucide-react';
import type { FirebaseUser } from './firebase';
import { detectInitialLocale, getLocaleFromPath, getGuidePathForLocale, applyDocumentLocale, saveUserLocale, getT, formatStr, type Locale } from './i18n';
import { SFX, setSoundEnabled } from './utils/sfx';
import { getClientContext, recordMatchForSessionCarryover, registerTelemetrySender, trackTelemetryEvent } from './utils/telemetry';
import { LobbyScreen } from './components/LobbyScreen';
import { MatchScreen } from './components/MatchScreen';
import { ModalDialog } from './components/ModalDialog';
import { GameOverFallback } from './components/GameOverFallback';
import { TermsScreen } from './components/TermsScreen';
import { OpponentAvatar, PlayerAvatar, preloadMascots } from './components/Avatars';
import { sanitizeHandle, isValidHandleFormat } from '../shared/game-engine.js';
import type { LeaderboardEntry, MatchActiveState, MatchEndData, Move, PlayerStats } from './types';

const AnalyticsDashboard = lazy(() => import('./components/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard })));
const GuideScreen = lazy(() => import('./components/GuideScreen').then((m) => ({ default: m.GuideScreen })));

const ACTIVE_MATCH_KEY = 'pdo_active_match';

function saveActiveMatchToken(matchId: string, reconnectToken?: string) {
  if (!reconnectToken) return;
  try {
    sessionStorage.setItem(ACTIVE_MATCH_KEY, JSON.stringify({ matchId, reconnectToken }));
  } catch {
    // ignore storage quota errors
  }
}

function readActiveMatchToken(): { matchId: string; reconnectToken: string } | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.matchId === 'string' && typeof parsed?.reconnectToken === 'string') {
      return { matchId: parsed.matchId, reconnectToken: parsed.reconnectToken };
    }
  } catch {
    // ignore
  }
  return null;
}

function clearActiveMatchToken() {
  try {
    sessionStorage.removeItem(ACTIVE_MATCH_KEY);
  } catch {
    // ignore
  }
}

interface GameOverBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface GameOverBoundaryState {
  hasError: boolean;
}

class GameOverErrorBoundary extends React.Component<GameOverBoundaryProps, GameOverBoundaryState> {
  state: GameOverBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GameOverBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    trackTelemetryEvent('result_render_failed');
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const EMPTY_STATS: PlayerStats = {
  rankedCoins: 0,
  rankedRounds: 0,
  rankedMatches: 0,
  rankedAvg: 0,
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
  coopDecisionMsSum: 0,
  coopDecisionCount: 0,
  betrayDecisionMsSum: 0,
  betrayDecisionCount: 0
};

function getInitialNonRootPath(): string | null {
  const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  return path === '/' ? null : path;
}

function isTermsPath(p: string | null): boolean {
  return p === '/terms' || p === '/termos';
}

function isGuidePath(p: string | null): boolean {
  if (!p) return false;
  const clean = p.toLowerCase();
  return clean === '/guide' || /^\/(pt|es|fr|de|ja|ko|zh)\/(guia|guide)$/.test(clean);
}

function isLocalePath(p: string | null): boolean {
  return Boolean(p && getLocaleFromPath(p));
}

export function App() {
  const [pendingPath, setPendingPath] = useState<string | null>(() => {
    const p = getInitialNonRootPath();
    return isTermsPath(p) || isGuidePath(p) || isLocalePath(p) ? null : p;
  });
  const [route, setRoute] = useState<'game' | 'terms' | 'guide' | 'checking' | 'analytics'>(() => {
    const p = getInitialNonRootPath();
    if (isTermsPath(p)) return 'terms';
    if (isGuidePath(p)) return 'guide';
    if (!p || isLocalePath(p)) return 'game';
    return 'checking';
  });
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const t = getT(locale);

  const [screen, setScreen] = useState<'lobby' | 'match' | 'gameover'>('lobby');
  const [soundOn, setSoundOn] = useState(true);

  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [profile, setProfile] = useState<PlayerStats | null>(null);
  const [sessionStats, setSessionStats] = useState<PlayerStats>(EMPTY_STATS);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authStep, setAuthStep] = useState<'google' | 'handle'>('google');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [claimLoading, setClaimLoading] = useState(false);
  const [showBrowserFallback, setShowBrowserFallback] = useState(false);
  const [standaloneUrl, setStandaloneUrl] = useState('');
  const [handleInput, setHandleInput] = useState('');
  const [handleStatus, setHandleStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');
  const [handleSuggestions, setHandleSuggestions] = useState<string[]>([]);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [gameOverRetryKey, setGameOverRetryKey] = useState(0);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [wsReady, setWsReady] = useState(false);
  const [mmOpen, setMmOpen] = useState(false);
  const [matchState, setMatchState] = useState<MatchActiveState | null>(null);
  const [matchEnd, setMatchEnd] = useState<MatchEndData | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const fbModRef = useRef<typeof import('./firebase') | null>(null);
  const fbUserRef = useRef<FirebaseUser | null>(null);
  const pendingPlayRef = useRef(false);
  const lobbyViewSentRef = useRef(false);
  const localeRef = useRef<Locale>(locale);
  const authModalOpenRef = useRef(authModalOpen);
  const matchEndAtRef = useRef<number>(0);
  const matchStateRef = useRef<MatchActiveState | null>(null);

  localeRef.current = locale;
  authModalOpenRef.current = authModalOpen;
  fbUserRef.current = fbUser;
  matchStateRef.current = matchState;

  // Fresh-promise dynamic loader keyed by retry attempt so a rejected chunk never stays cached
  const LazyGameOverScreen = useMemo(
    () => lazy(() => import('./components/GameOverScreen').then((m) => ({ default: m.GameOverScreen }))),
    [gameOverRetryKey]
  );

  const ensureFirebase = useCallback(async () => {
    if (!fbModRef.current) {
      fbModRef.current = await import('./firebase');
    }
    return fbModRef.current;
  }, []);

  // Apply DOM lang + title matching active route without forcing localStorage override
  useEffect(() => {
    const pageType = route === 'guide' ? 'guide' : route === 'terms' ? 'terms' : 'game';
    applyDocumentLocale(locale, pageType);
  }, [locale, route]);

  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'set_locale', locale }));
    }
  }, [locale]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
        const json = await res.json();
        setLeaderboard(json.entries || []);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const fetchProfile = useCallback(async (user: FirebaseUser) => {
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setProfile(json.profile || null);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'auth', idToken: token, locale: localeRef.current }));
        }
        return json.profile as PlayerStats | null;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  useEffect(() => {
    preloadMascots();
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  // Lazy-load Firebase Auth session listener (immediately on /analytics, idle on Home for mobile perf)
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;

    const initAuth = async () => {
      try {
        const fb = await ensureFirebase();
        if (cancelled) return;
        if (!fb.auth) {
          setAuthResolved(true);
          return;
        }
        unsub = fb.onAuthStateChanged(fb.auth, async (user) => {
          setFbUser(user);
          setAuthResolved(true);
          if (user) {
            const prof = await fetchProfile(user);
            if (!prof && authModalOpenRef.current) setAuthStep('handle');
          } else {
            setProfile(null);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'auth', idToken: null, locale: localeRef.current }));
            }
          }
        });
      } catch {
        setAuthResolved(true);
      }
    };

    if (route === 'analytics' || route === 'checking') {
      initAuth();
    } else {
      const win = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
      if (typeof win.requestIdleCallback === 'function') {
        const id = win.requestIdleCallback(() => initAuth(), { timeout: 1800 });
        return () => {
          cancelled = true;
          unsub?.();
          (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
        };
      }
      const tm = window.setTimeout(initAuth, 800);
      return () => {
        cancelled = true;
        unsub?.();
        window.clearTimeout(tm);
      };
    }

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [ensureFirebase, fetchProfile, route]);

  // Verify any non-root path strictly server-side; zero secret path or owner UID in client JS.
  useEffect(() => {
    if (route !== 'checking' || !authResolved) return;
    if (!pendingPath || !fbUser) {
      window.history.replaceState(null, '', '/');
      setPendingPath(null);
      setRoute('game');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const token = await fbUser.getIdToken();
        const res = await fetch(`/api/admin/access?path=${encodeURIComponent(pendingPath)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (cancelled) return;
        if (res.ok) {
          setRoute('analytics');
          return;
        }
      } catch {
        // fall through to silent redirect
      }
      if (!cancelled) {
        window.history.replaceState(null, '', '/');
        setPendingPath(null);
        setRoute('game');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [route, authResolved, fbUser, pendingPath]);

  useEffect(() => {
    const onPopState = () => {
      const p = getInitialNonRootPath();
      if (isTermsPath(p)) {
        applyDocumentLocale(localeRef.current, 'terms');
        setPendingPath(null);
        setRoute('terms');
      } else if (isGuidePath(p)) {
        const nextLoc = (p && getLocaleFromPath(p)) || localeRef.current;
        applyDocumentLocale(nextLoc, 'guide');
        setLocale(nextLoc);
        setPendingPath(null);
        setRoute('guide');
      } else if (p && getLocaleFromPath(p)) {
        const nextLoc = getLocaleFromPath(p)!;
        applyDocumentLocale(nextLoc, 'game');
        setLocale(nextLoc);
        setPendingPath(null);
        setRoute('game');
      } else if (!p) {
        applyDocumentLocale(localeRef.current, 'game');
        setPendingPath(null);
        setRoute('game');
      } else {
        setPendingPath(p);
        setRoute('checking');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!matchState || matchState.reconnectRemaining === null || matchState.reconnectRemaining <= 0) return;
    const id = window.setInterval(() => {
      setMatchState((prev) => {
        if (!prev || prev.reconnectRemaining === null) return prev;
        return { ...prev, reconnectRemaining: Math.max(0, prev.reconnectRemaining - 0.1) };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [matchState?.reconnectRemaining !== null]);

  useEffect(() => {
    if (route !== 'game') return;
    let closedByUnmount = false;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = async () => {
        setWsReady(true);
        registerTelemetrySender((payload) => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify(payload));
              return true;
            } catch {
              return false;
            }
          }
          return false;
        });
        const context = getClientContext();
        const user = fbUserRef.current || fbModRef.current?.auth?.currentUser || null;
        if (user) {
          try {
            const token = await user.getIdToken();
            ws.send(JSON.stringify({ type: 'auth', idToken: token, locale: localeRef.current, context }));
          } catch {
            ws.send(JSON.stringify({ type: 'auth', locale: localeRef.current, context }));
          }
        } else {
          ws.send(JSON.stringify({ type: 'auth', locale: localeRef.current, context }));
        }

        if (!lobbyViewSentRef.current) {
          lobbyViewSentRef.current = true;
          trackTelemetryEvent('lobby_view');
        }

        const activeToken = readActiveMatchToken();
        if (activeToken) {
          ws.send(
            JSON.stringify({
              type: 'reconnect',
              matchId: activeToken.matchId,
              reconnectToken: activeToken.reconnectToken
            })
          );
          return;
        }

        if (pendingPlayRef.current) {
          pendingPlayRef.current = false;
          setMmOpen(true);
          ws.send(JSON.stringify({ type: 'queue_join', locale: localeRef.current, context }));
        }
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'match_start') {
          setMmOpen(false);
          setMatchEnd(null);
          saveActiveMatchToken(msg.matchId, msg.reconnectToken);
          setMatchState({
            matchId: msg.matchId,
            mode: msg.mode === 'lab' ? 'lab' : 'ranked',
            labProgress: msg.labProgress || null,
            round: 1,
            playerScore: 0,
            opponentScore: 0,
            opponentAlias: msg.opponentAlias,
            history: [],
            inactiveStreak: 0,
            maxInactive: msg.maxInactive || 2,
            roundSeconds: msg.roundSeconds || 12,
            remainingSeconds: msg.roundSeconds || 12,
            locked: false,
            selectedMove: null,
            playerStatus: 'turn',
            opponentStatus: 'thinking',
            reconnectRemaining: null,
            lastFeedback: null
          });
          setScreen('match');
          return;
        }

        if (msg.type === 'match_snapshot') {
          setMmOpen(false);
          setMatchEnd(null);
          if (msg.reconnectToken) saveActiveMatchToken(msg.matchId, msg.reconnectToken);
          setMatchState({
            matchId: msg.matchId,
            mode: msg.mode === 'lab' ? 'lab' : 'ranked',
            labProgress: msg.labProgress || null,
            round: msg.round,
            playerScore: msg.playerScore,
            opponentScore: msg.opponentScore,
            opponentAlias: msg.opponentAlias,
            history: msg.history || [],
            inactiveStreak: msg.inactiveStreak ?? 0,
            maxInactive: msg.maxInactive || 2,
            roundSeconds: msg.roundSeconds || 12,
            remainingSeconds:
              typeof msg.remainingSeconds === 'number' ? msg.remainingSeconds : msg.roundSeconds || 12,
            locked: !!msg.locked,
            selectedMove: msg.selectedMove || null,
            playerStatus: msg.playerStatus || (msg.locked ? (msg.selectedMove === 'C' ? 'coop' : 'betray') : 'turn'),
            opponentStatus: msg.opponentStatus || 'thinking',
            reconnectRemaining: null,
            lastFeedback: msg.lastFeedback || null
          });
          setScreen('match');
          return;
        }

        if (msg.type === 'reconnect_failed') {
          clearActiveMatchToken();
          if (matchStateRef.current) {
            setMatchState(null);
            setScreen('lobby');
          }
          return;
        }

        if (msg.type === 'opponent_reconnected') {
          setMatchState((prev) =>
            prev
              ? {
                  ...prev,
                  opponentStatus: prev.opponentStatus === 'disconnected' ? 'thinking' : prev.opponentStatus,
                  reconnectRemaining: null
                }
              : prev
          );
          return;
        }

        if (msg.type === 'round_start') {
          setMatchState((prev) =>
            prev
              ? {
                  ...prev,
                  round: msg.round,
                  remainingSeconds: prev.roundSeconds,
                  locked: false,
                  selectedMove: null,
                  playerStatus: 'turn',
                  opponentStatus: 'thinking',
                  lastFeedback: null,
                  reconnectRemaining: null
                }
              : prev
          );
          return;
        }

        if (msg.type === 'move_locked') {
          setMatchState((prev) => {
            if (!prev) return prev;
            if (msg.byYou) {
              return {
                ...prev,
                locked: true,
                selectedMove: msg.move,
                playerStatus: msg.isAutoTimeout ? 'auto' : msg.move === 'C' ? 'coop' : 'betray'
              };
            }
            return { ...prev, opponentStatus: 'ready' };
          });
          return;
        }

        if (msg.type === 'inactivity_warning') {
          SFX.betray();
          setMatchState((prev) => (prev ? { ...prev, inactiveStreak: msg.streak } : prev));
          return;
        }

        if (msg.type === 'opponent_disconnected') {
          SFX.betray();
          setMatchState((prev) =>
            prev ? { ...prev, opponentStatus: 'disconnected', reconnectRemaining: msg.graceSeconds || 8 } : prev
          );
          return;
        }

        if (msg.type === 'round_result') {
          const outcomeKey = `${msg.you}${msg.them}` as 'CC' | 'BC' | 'CB' | 'BB';
          if (msg.youPts >= 3) SFX.coin();
          else SFX.betray();

          setMatchState((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              locked: true,
              playerScore: msg.playerScore,
              opponentScore: msg.opponentScore,
              inactiveStreak: msg.inactiveStreak ?? 0,
              playerStatus: msg.youAutoTimeout ? 'auto' : msg.you === 'C' ? 'coop' : 'betray',
              opponentStatus: msg.them === 'C' ? 'coop' : 'betray',
              lastFeedback: { outcomeKey, youPts: msg.youPts, themPts: msg.themPts },
              history: prev.history.some((h) => h.round === msg.round)
                ? prev.history.map((h) =>
                    h.round === msg.round
                      ? {
                          round: msg.round,
                          you: msg.you,
                          them: msg.them,
                          youPts: msg.youPts,
                          themPts: msg.themPts,
                          youDecisionMs: msg.youDecisionMs,
                          youAutoTimeout: !!msg.youAutoTimeout,
                          themAutoTimeout: !!msg.themAutoTimeout
                        }
                      : h
                  )
                : [
                    ...prev.history,
                    {
                      round: msg.round,
                      you: msg.you,
                      them: msg.them,
                      youPts: msg.youPts,
                      themPts: msg.themPts,
                      youDecisionMs: msg.youDecisionMs,
                      youAutoTimeout: !!msg.youAutoTimeout,
                      themAutoTimeout: !!msg.themAutoTimeout
                    }
                  ]
            };
          });
          return;
        }

        if (msg.type === 'stats_updated') {
          fetchLeaderboard();
          const u = fbUserRef.current;
          if (u) fetchProfile(u);
          return;
        }

        if (msg.type === 'match_end') {
          clearActiveMatchToken();
          matchEndAtRef.current = Date.now();
          if (msg.mode === 'lab' && msg.labAssessment) {
            trackTelemetryEvent('lab_completed');
          } else {
            recordMatchForSessionCarryover(msg.history);
          }
          if (msg.endReason === 'wo_disconnect_win' || msg.playerScore > msg.opponentScore) SFX.fanfare();
          else SFX.betray();

          if (!fbUserRef.current && msg.guestSessionDelta) {
            const m = msg.localStats;
            setSessionStats((prev) => ({
              ...prev,
              rankedCoins: prev.rankedCoins + msg.guestSessionDelta.coins,
              rankedRounds: prev.rankedRounds + msg.guestSessionDelta.rounds,
              rankedMatches: prev.rankedMatches + msg.guestSessionDelta.matches,
              totalMatches: prev.totalMatches + msg.guestSessionDelta.matches,
              totalRounds: prev.totalRounds + msg.guestSessionDelta.rounds,
              coops: prev.coops + m.coops,
              betrays: prev.betrays + m.betrays,
              r1Coops: prev.r1Coops + m.r1Coops,
              r1Total: prev.r1Total + m.r1Total,
              retaliateCount: prev.retaliateCount + m.retaliateCount,
              retaliateOpp: prev.retaliateOpp + m.retaliateOpp,
              forgiveCount: prev.forgiveCount + m.forgiveCount,
              forgiveOpp: prev.forgiveOpp + m.forgiveOpp,
              lateBetrays: prev.lateBetrays + m.lateBetrays,
              lateTotal: prev.lateTotal + m.lateTotal,
              coopDecisionMsSum: prev.coopDecisionMsSum + m.coopDecisionMsSum,
              coopDecisionCount: prev.coopDecisionCount + m.coopDecisionCount,
              betrayDecisionMsSum: prev.betrayDecisionMsSum + m.betrayDecisionMsSum,
              betrayDecisionCount: prev.betrayDecisionCount + m.betrayDecisionCount
            }));
          }

          setMatchEnd({
            ...(msg as MatchEndData),
            labGuessOptions: Array.isArray(msg.labGuessOptions) ? msg.labGuessOptions : null,
            labGuessReveal: null
          });
          setMatchState(null);
          setScreen('gameover');

          window.setTimeout(() => {
            fetchLeaderboard();
            const u = fbUserRef.current;
            if (u) fetchProfile(u);
          }, 2000);
        }
      };

      ws.onclose = () => {
        setWsReady(false);
        registerTelemetrySender(null);
        if (!closedByUnmount) {
          reconnectTimerRef.current = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closedByUnmount = true;
      registerTelemetrySender(null);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [route, fetchLeaderboard, fetchProfile]);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) SFX.click();
  };

  const handlePlay = () => {
    SFX.click();
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      pendingPlayRef.current = true;
      setMmOpen(true);
      return;
    }
    setMmOpen(true);
    ws.send(JSON.stringify({ type: 'queue_join', locale, context: getClientContext() }));
  };

  const sendWs = (payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  };

  const handleCancelMatchmaking = () => {
    SFX.click();
    pendingPlayRef.current = false;
    setMmOpen(false);
    sendWs({ type: 'queue_cancel' });
  };

  const handleStartLab = (length: 4 | 6 | 10) => {
    SFX.click();
    if (!sendWs({ type: 'lab_start', length, locale })) return;
    trackTelemetryEvent('lab_started');
    setMmOpen(true);
  };

  const handleLabNext = () => {
    SFX.click();
    sendWs({ type: 'lab_next' });
  };

  const handleLabExit = () => {
    SFX.click();
    clearActiveMatchToken();
    sendWs({ type: 'lab_exit' });
    setMatchState(null);
    setMatchEnd(null);
    setScreen('lobby');
    fetchLeaderboard();
  };

  const handleMove = (choice: Move) => {
    const current = matchStateRef.current;
    if (!current || current.locked || current.lastFeedback !== null) return;
    const requestId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `m_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    if (!sendWs({ type: 'move', choice, round: current.round, requestId })) {
      return;
    }
    SFX.click();
    setMatchState((prev) =>
      prev ? { ...prev, locked: true, selectedMove: choice, playerStatus: choice === 'C' ? 'coop' : 'betray' } : prev
    );
  };

  const handleLeaveMatch = () => {
    SFX.click();
    clearActiveMatchToken();
    sendWs({ type: 'leave_match' });
    setMatchState(null);
    setScreen('lobby');
  };

  const handleTuringGuess = async (guessHuman: boolean) => {
    if (!matchEnd) return;
    SFX.click();
    const decisionMs = matchEndAtRef.current > 0 ? Math.max(0, Math.min(300_000, Date.now() - matchEndAtRef.current)) : 0;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (fbUser) headers.Authorization = `Bearer ${await fbUser.getIdToken()}`;
      const res = await fetch(`/api/match/${matchEnd.matchId}/turing`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ guessHuman, decisionMs })
      });
      if (res.ok) {
        const reveal = await res.json();
        setMatchEnd((prev) => (prev ? { ...prev, reveal } : prev));
        if (reveal.correct) SFX.coin();
        else SFX.betray();
      }
    } catch {
      // ignore
    }
  };

  const handleLabGuess = useCallback(async (guessedBotId: string) => {
    if (!matchEnd) return;
    SFX.click();
    try {
      const res = await fetch(`/api/match/${matchEnd.matchId}/lab-guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guessedBotId })
      });
      if (!res.ok) return;
      const reveal = await res.json();
      setMatchEnd((prev) => {
        if (!prev) return prev;
        let nextAssessment = prev.labAssessment || null;
        if (nextAssessment && nextAssessment.opponentsFaced.length > 0) {
          const ops = [...nextAssessment.opponentsFaced];
          const lastIdx = ops.length - 1;
          ops[lastIdx] = {
            ...ops[lastIdx],
            guessedBotId: reveal.guessedBotId,
            guessCorrect: Boolean(reveal.correct)
          };
          nextAssessment = { ...nextAssessment, opponentsFaced: ops };
        }
        return {
          ...prev,
          labGuessReveal: {
            actualBotId: reveal.actualBotId,
            guessedBotId: reveal.guessedBotId,
            correct: Boolean(reveal.correct)
          },
          labAssessment: nextAssessment
        };
      });
      if (reveal.correct) SFX.coin();
      else SFX.betray();
    } catch {
      // ignore transient network errors
    }
  }, [matchEnd]);

  const handleOpenAuth = async () => {
    SFX.click();
    setAuthError(null);
    setShowBrowserFallback(window.self !== window.top);
    setAuthStep(fbUser && !profile?.handle ? 'handle' : 'google');
    setAuthModalOpen(true);
    try {
      const fb = await ensureFirebase();
      setStandaloneUrl(fb.getStandaloneUrl());
    } catch {
      // ignore
    }
  };

  const handleGoogleLogin = async () => {
    SFX.click();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const fb = await ensureFirebase();
      setStandaloneUrl(fb.getStandaloneUrl());
      const user = await fb.signInWithGoogle();
      if (user) {
        setFbUser(user);
        const prof = await fetchProfile(user);
        if (prof?.handle) {
          setAuthModalOpen(false);
          SFX.fanfare();
        } else {
          setAuthStep('handle');
        }
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowBrowserFallback(true);
      }
      setAuthError((err as Error)?.message || 'Sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const checkHandle = useCallback(async (raw: string) => {
    const clean = sanitizeHandle(raw);
    setHandleInput(clean);
    setHandleSuggestions([]);
    if (!isValidHandleFormat(clean)) {
      setHandleStatus(clean.length > 0 ? 'invalid' : 'idle');
      return;
    }
    setHandleStatus('checking');
    try {
      const res = await fetch(`/api/handles/check?handle=${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (json.available) {
        setHandleStatus('ok');
      } else {
        setHandleStatus('taken');
        setHandleSuggestions([
          `${clean.slice(0, 12)}_${Math.floor(10 + Math.random() * 89)}`,
          `${clean.slice(0, 12)}_gt`
        ]);
      }
    } catch {
      setHandleStatus('invalid');
    }
  }, []);

  const handleClaimHandle = async () => {
    if (!fbUser || handleStatus !== 'ok' || claimLoading) return;
    SFX.click();
    setClaimLoading(true);
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/profile/claim-handle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          handle: handleInput,
          locale
        })
      });
      if (res.ok) {
        const json = await res.json();
        setProfile(json.profile);
        setSessionStats(EMPTY_STATS);
        setAuthModalOpen(false);
        trackTelemetryEvent('guest_to_ranked');
        SFX.fanfare();
        fetchLeaderboard();
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'auth', idToken: token, locale, context: getClientContext() }));
        }
      } else if (res.status === 409) {
        setHandleStatus('taken');
      }
    } catch {
      setHandleStatus('invalid');
    } finally {
      setClaimLoading(false);
    }
  };

  const handleLogout = async () => {
    SFX.click();
    const fb = await ensureFirebase();
    await fb.logoutFirebase();
    setProfile(null);
    setSessionStats(EMPTY_STATS);
    setConfirmDeleteOpen(false);
    setAccountModalOpen(false);
  };

  const handleDeleteAccount = async () => {
    if (!fbUser || deleteLoading) return;
    SFX.click();
    setDeleteLoading(true);
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/profile', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        clearActiveMatchToken();
        const fb = await ensureFirebase();
        await fb.logoutFirebase();
        setProfile(null);
        setSessionStats(EMPTY_STATS);
        setConfirmDeleteOpen(false);
        setAccountModalOpen(false);
        fetchLeaderboard();
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const userHandle = profile?.handle || null;
  const userAvg = profile?.rankedAvg || 0;
  const userRank =
    userHandle && leaderboard.length > 0
      ? (() => {
          const i = leaderboard.findIndex((e) => e.handle === userHandle);
          return i >= 0 ? i + 1 : null;
        })()
      : null;

  const loadingFallback = (
    <div className="min-h-[100dvh] flex items-center justify-center">
      <div className="flex items-center gap-2 text-sm font-bold text-[#544E46]">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>{t.loadingLabel}</span>
      </div>
    </div>
  );

  if (route === 'checking') {
    return <main className="min-h-[100dvh]">{loadingFallback}</main>;
  }

  const guideHref = getGuidePathForLocale(locale);
  const homeHref = locale === 'en' ? '/' : `/${locale}`;

  const openTerms = () => {
    SFX.click();
    if (window.location.pathname !== '/terms') {
      window.history.pushState(null, '', '/terms');
    }
    applyDocumentLocale(locale, 'terms');
    setRoute('terms');
    window.scrollTo({ top: 0 });
  };

  const closeTerms = () => {
    SFX.click();
    window.history.pushState(null, '', homeHref);
    applyDocumentLocale(locale, 'game');
    setRoute('game');
  };

  const openGuide = () => {
    SFX.click();
    if (window.location.pathname !== guideHref) {
      window.history.pushState(null, '', guideHref);
    }
    applyDocumentLocale(locale, 'guide');
    setRoute('guide');
    window.scrollTo({ top: 0 });
  };

  const closeGuide = () => {
    SFX.click();
    window.history.pushState(null, '', homeHref);
    applyDocumentLocale(locale, 'game');
    setScreen('lobby');
    setRoute('game');
    window.scrollTo({ top: 0 });
  };

  if (route === 'terms') {
    return (
      <main className="min-h-[100dvh]">
        <TermsScreen t={t} onBack={closeTerms} />
      </main>
    );
  }

  if (route === 'guide') {
    return (
      <main className="min-h-[100dvh]">
        <Suspense fallback={loadingFallback}>
          <GuideScreen
            locale={locale}
            homeHref={homeHref}
            onChangeLocale={(loc) => {
              SFX.click();
              saveUserLocale(loc, 'guide');
              setLocale(loc);
              window.history.replaceState(null, '', getGuidePathForLocale(loc));
            }}
            onBack={closeGuide}
          />
        </Suspense>
      </main>
    );
  }

  if (route === 'analytics') {
    if (!authResolved || !fbUser) {
      return <main className="min-h-[100dvh]">{loadingFallback}</main>;
    }
    const goHome = () => {
      window.history.replaceState(null, '', '/');
      setPendingPath(null);
      setRoute('game');
    };
    return (
      <main className="min-h-[100dvh]">
        <Suspense fallback={loadingFallback}>
          <AnalyticsDashboard
            fbUser={fbUser}
            onUnauthorized={goHome}
            onBackToGame={goHome}
          />
        </Suspense>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] flex flex-col">
      {screen === 'lobby' && (
        <LobbyScreen
          locale={locale}
          t={t}
          onChangeLocale={(loc) => {
            SFX.click();
            saveUserLocale(loc, 'game');
            setLocale(loc);
            if (getLocaleFromPath()) {
              window.history.replaceState(null, '', loc === 'en' ? '/' : `/${loc}`);
            }
          }}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onPlay={handlePlay}
          onStartLab={handleStartLab}
          onOpenPrivacy={openTerms}
          onOpenGuide={openGuide}
          guideHref={guideHref}
          isLoggedIn={!!fbUser}
          userHandle={userHandle}
          userRank={userRank}
          userAvg={userAvg}
          onAccountClick={() => {
            if (fbUser && profile?.handle) {
              setConfirmDeleteOpen(false);
              setAccountModalOpen(true);
            } else {
              handleOpenAuth();
            }
          }}
          onOpenAuth={handleOpenAuth}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          wsConnecting={!wsReady}
        />
      )}

      {screen === 'match' && matchState && (
        <MatchScreen
          t={t}
          match={matchState}
          playerHandle={userHandle ? `@${userHandle}` : t.guest}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onLeave={handleLeaveMatch}
          onMove={handleMove}
        />
      )}

      {screen === 'gameover' && matchEnd && (
        <GameOverErrorBoundary
          key={gameOverRetryKey}
          fallback={
            <GameOverFallback
              t={t}
              data={matchEnd}
              onRetry={() => {
                trackTelemetryEvent('result_retry');
                setGameOverRetryKey((k) => k + 1);
              }}
              onPlayAgain={handlePlay}
              onBackToLobby={() => {
                SFX.click();
                setScreen('lobby');
                fetchLeaderboard();
              }}
            />
          }
        >
          <Suspense fallback={loadingFallback}>
            <LazyGameOverScreen
              locale={locale}
              t={t}
              data={matchEnd}
              playerHandle={userHandle ? `@${userHandle}` : t.guest}
              isLoggedIn={!!(fbUser && profile?.handle)}
              userRank={userRank}
              onTuringGuess={handleTuringGuess}
              onOpenAuth={handleOpenAuth}
              onPlayAgain={handlePlay}
              onOpenGuide={openGuide}
              guideHref={guideHref}
              onLabNext={handleLabNext}
              onLabExit={handleLabExit}
              onLabGuess={handleLabGuess}
              onBackToLobby={() => {
                SFX.click();
                setScreen('lobby');
                fetchLeaderboard();
              }}
            />
          </Suspense>
        </GameOverErrorBoundary>
      )}

      {/* Matchmaking Modal */}
      <ModalDialog open={mmOpen} onClose={handleCancelMatchmaking} ariaLabel={t.matchmakingTitle} maxWidthClass="max-w-[300px]">
        <div className="text-center flex flex-col items-center gap-2">
          <div className="w-20 h-20 rounded-2xl bg-[#EFE7D8] border-2 border-[#1B1916] shadow-[0_4px_0_rgba(27,25,22,0.14)] flex items-end justify-center p-1.5">
            <OpponentAvatar mood="neutral" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#1B1916] m-0 mt-1">
            {wsReady ? t.matchmakingTitle : t.connectingLabel}
          </h2>
          <p className="text-xs font-semibold text-[#544E46] m-0">{t.matchmakingSub}</p>
          <div className="flex justify-center gap-1.5 my-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B1916] thinking-dot" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B1916] thinking-dot" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B1916] thinking-dot" />
          </div>
          <button type="button" onClick={handleCancelMatchmaking} className="pill-btn px-5 py-2 text-xs font-extrabold">
            {t.cancel}
          </button>
        </div>
      </ModalDialog>

      {/* Auth & Claim Handle Modal */}
      <ModalDialog open={authModalOpen} onClose={() => setAuthModalOpen(false)} ariaLabel={t.authTitle}>
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          aria-label={t.closeModal}
          className="pill-btn w-8 h-8 flex items-center justify-center absolute top-4 right-4"
        >
          <X className="w-4 h-4" strokeWidth={2.25} />
        </button>

        {authStep === 'google' ? (
          <div className="flex flex-col gap-3">
            <div>
              <span className="font-mono-num text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#2553C7] text-white">
                {t.authStep1}
              </span>
              <h2 className="font-display text-xl font-bold mt-2 mb-0 text-[#1B1916]">{t.authTitle}</h2>
              <p className="text-xs font-semibold text-[#544E46] mt-0.5 mb-0">{t.authSub}</p>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleLogin}
              className="play-btn w-full bg-white py-3 px-4 flex items-center justify-center gap-2.5 text-sm font-extrabold text-[#1B1916] disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
                  <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z" />
                </svg>
              )}
              <span>{authLoading ? t.loadingLabel : t.continueGoogle}</span>
            </button>

            {authError && <div className="text-[11px] font-bold text-[#C92532] text-center">{authError}</div>}

            {showBrowserFallback && standaloneUrl && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pill-btn py-2 text-center text-xs font-extrabold text-[#2553C7] bg-[#E5EFF7] border-[#B6CBE0]"
              >
                {t.openInBrowser}
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <span className="font-mono-num text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#1D773F] text-white">
                {t.authStep2}
              </span>
              <h2 className="font-display text-xl font-bold mt-2 mb-0 text-[#1B1916]">{t.chooseHandleTitle}</h2>
              <p className="text-xs font-semibold text-[#544E46] mt-0.5 mb-0">{t.chooseHandleSub}</p>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-base font-extrabold text-[#544E46]">
                @
              </span>
              <input
                type="text"
                maxLength={16}
                value={handleInput}
                onChange={(e) => checkHandle(e.target.value)}
                placeholder="your_nick"
                className="w-full bg-white border-2 border-[#DDD4C2] focus:border-[#2553C7] rounded-2xl pl-8 pr-3 py-2.5 font-mono-num text-sm font-bold focus:outline-none"
              />
            </div>

            <div
              className={`text-xs font-bold min-h-[18px] ${
                handleStatus === 'ok'
                  ? 'text-[#1D773F]'
                  : handleStatus === 'taken' || handleStatus === 'invalid'
                    ? 'text-[#C92532]'
                    : 'text-[#544E46]'
              }`}
            >
              {handleStatus === 'ok'
                ? formatStr(t.handleAvailable, { h: handleInput })
                : handleStatus === 'taken'
                  ? formatStr(t.handleTaken, { h: handleInput })
                  : t.handleRuleHint}
            </div>

            {handleSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#544E46]">{t.handleSuggestions}</span>
                {handleSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => checkHandle(s)}
                    className="pill-btn px-2.5 py-1 font-mono-num text-xs font-bold"
                  >
                    @{s}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={handleStatus !== 'ok' || claimLoading}
              onClick={handleClaimHandle}
              className="play-btn w-full bg-[#1D773F] text-white py-3 text-sm font-extrabold disabled:opacity-60"
            >
              {claimLoading ? t.loadingLabel : t.confirmHandleBtn}
            </button>
          </div>
        )}
      </ModalDialog>

      {/* Account Profile Modal */}
      <ModalDialog
        open={accountModalOpen}
        onClose={() => {
          setConfirmDeleteOpen(false);
          setAccountModalOpen(false);
        }}
        ariaLabel="Account"
      >
        <button
          type="button"
          onClick={() => {
            setConfirmDeleteOpen(false);
            setAccountModalOpen(false);
          }}
          aria-label={t.closeModal}
          className="pill-btn w-8 h-8 flex items-center justify-center absolute top-4 right-4"
        >
          <X className="w-4 h-4" strokeWidth={2.25} />
        </button>
        {profile && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-[#E5EFF7] border-2 border-[#1B1916] p-1 shrink-0 flex items-end justify-center">
                <PlayerAvatar mood="happy" />
              </div>
              <div className="min-w-0 pr-6">
                <div className="font-mono-num text-base font-extrabold truncate text-[#1B1916]">@{profile.handle}</div>
                <div className="text-[11px] font-semibold text-[#544E46] truncate">Google Account</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="surface-card p-2.5 bg-white">
                <div className="text-[10px] font-bold uppercase text-[#544E46]">{t.careerAvg}</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5 text-[#1B1916]">{profile.rankedAvg.toFixed(2)}</div>
              </div>
              <div className="surface-card p-2.5 bg-white">
                <div className="text-[10px] font-bold uppercase text-[#544E46]">{t.matchesLabel}</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5 text-[#1B1916]">{profile.rankedMatches}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="play-btn w-full bg-[#C92532] text-white py-2.5 text-sm font-extrabold"
            >
              {t.signOut}
            </button>

            <div className="pt-2 border-t border-[#EDE6D6]">
              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  data-testid="delete-account-btn"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="w-full py-2 text-xs font-bold text-[#A51D28] hover:underline flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={2.25} />
                  <span>{t.deleteAccountBtn}</span>
                </button>
              ) : (
                <div className="flex flex-col gap-2 bg-[#FCE8EA] border border-[#C92532]/30 rounded-xl p-2.5">
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={handleDeleteAccount}
                    className="play-btn w-full bg-[#A51D28] text-white py-2 text-xs font-extrabold disabled:opacity-60"
                  >
                    {deleteLoading ? t.loadingLabel : t.deleteAccountConfirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="pill-btn w-full py-1.5 text-xs font-bold"
                  >
                    {t.deleteAccountCancel}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </main>
  );
}

export default App;
