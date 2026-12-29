import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  Download,
  Search,
  Activity,
  Users,
  Clock,
  Brain,
  Globe,
  FlaskConical,
  Share2,
  Smartphone,
  Database,
  Filter
} from 'lucide-react';
import type { FirebaseUser } from '../firebase';
import { SqlWorkbench } from './SqlWorkbench';

interface OverviewData {
  generatedAt: string;
  live: { activeMatches: number; queuedClients: number; connectedSockets: number };
  totals: {
    matches: number;
    rounds: number;
    registeredPlayers: number;
    qualifiedPatterns: number;
    avgRoundsPerMatch: number;
    coopPct: number;
    r1CoopPct: number;
    retaliatePct: number;
    forgivePct: number;
    turingTotal: number;
    turingCorrect: number;
    turingUnknownTotal?: number;
    turingAccuracyPct: number;
    coopDecisionMs: number;
    betrayDecisionMs: number;
    r1DecisionMs: number;
    afterBetrayedMs: number;
    afterCoopMs: number;
    avgTuringDecisionMs: number;
    avgDurationSec: number;
    socialEfficiencyPct: number;
    avgScoreGap: number;
    avgMaxBBStreak: number;
    avgForgiveLatency: number;
    probeRatePct: number;
    impulsivePct: number;
    deliberativePct: number;
  };
  markov: {
    pC_CC: number;
    pC_CB: number;
    pC_BC: number;
    pC_BB: number;
    ccT: number;
    cbT: number;
    bcT: number;
    bbT: number;
  };
  carryover: {
    r1CoopAfterBetrayedPct: number;
    r1CoopAfterBetrayedTotal: number;
    r1CoopCleanPct: number;
    r1CoopCleanTotal: number;
  };
  byCountry: Array<{ country: string; matches: number; coopPct: number; r1CoopPct: number }>;
  byRegion: Array<{ region: string; matches: number; coopPct: number }>;
  byLocalHour: Array<{ hour: number; matches: number; coopPct: number | null }>;
  byDevice: Array<{
    device: string;
    matches: number;
    coopPct: number;
    impulsivePct: number;
    deliberativePct: number;
  }>;
  byOs: Array<{ os: string; matches: number }>;
  referrers: Array<{ domain: string; matches: number }>;
  utmSources: Array<{ source: string; matches: number; events: number }>;
  funnel: {
    lobby_view?: number;
    queue_join?: number;
    queue_cancel?: number;
    guide_open?: number;
    share_open: number;
    share_native: number;
    share_download_png: number;
    share_copy_link: number;
    share_include_bot: number;
    guest_to_ranked: number;
    lab_started?: number;
    lab_completed?: number;
    result_rendered?: number;
    result_render_failed?: number;
    result_retry?: number;
  };
  turingByBot: Array<{
    id: string;
    total: number;
    guessedHumanPct: number;
    accuracyPct: number;
    avgDecisionMs: number;
  }>;
  attributionBias: {
    oppCoopWhenGuessedHumanPct: number;
    guessedHumanN: number;
    oppCoopWhenGuessedBotPct: number;
    guessedBotN: number;
  };
  roundBuckets: Array<{ bucket: string; total: number; coopPct: number }>;
  endReasons: Record<string, number>;
  locales: Record<string, number>;
  opponentKinds: Record<string, number>;
  botStats: Array<{ id: string; matches: number; avgPlayerPtsPerRd: number; avgOppPtsPerRd: number }>;
  archetypes: Record<string, number>;
  daily: Array<{
    date: string;
    matches: number;
    rounds: number;
    coopPct: number | null;
    turingTotal: number;
    turingCorrect: number;
  }>;
}

interface QueryResult {
  totalMatched: number;
  rowsReturned?: number;
  summary: {
    avgRounds: number;
    coopPct: number;
    avgP1PtsPerRd: number;
    avgP2PtsPerRd: number;
  };
  rows: Array<{
    schemaVersion?: number;
    mode?: string;
    isQa?: boolean;
    matchId: string;
    finishedAt: string;
    roundsCount: number;
    endReason: string;
    p1Id?: string | null;
    p2Id?: string | null;
    p1Handle: string;
    p2Handle: string;
    p1Score: number;
    p2Score: number;
    p1Source?: string;
    p2Source?: string;
    p1BotId?: string | null;
    p2BotId?: string | null;
    opponentKind: string;
    botId: string | null;
    locales: string[];
    p1Country?: string | null;
    p2Country?: string | null;
    p1Device?: string | null;
    p2Device?: string | null;
    p1LocalHour?: number | null;
    p2LocalHour?: number | null;
    durationSec: number | null;
    socialEfficiencyPct: number | null;
    turingGuess: 'human' | 'bot' | null;
    turingCorrect: boolean | null;
    movesCompact: string;
  }>;
}

interface AnalyticsDashboardProps {
  fbUser: FirebaseUser;
  onUnauthorized: () => void;
  onBackToGame: () => void;
}

type LabTab = 'overview' | 'geo' | 'behavior' | 'query';

const BUCKET_LABELS: Record<string, string> = {
  r1: 'R1',
  r2: 'R2',
  r3: 'R3',
  r4: 'R4',
  r5: 'R5',
  r6_8: 'R6–8',
  r9_12: 'R9–12',
  r13p: 'R13+'
};

const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Mobile',
  tablet: 'Tablet',
  desktop: 'Desktop'
};

const FUNNEL_LABELS: Array<{ key: keyof OverviewData['funnel']; label: string; color: string }> = [
  { key: 'lobby_view', label: 'Visitas no Lobby', color: 'bg-[#544E46]' },
  { key: 'queue_join', label: 'Entrou na fila', color: 'bg-[#2553C7]' },
  { key: 'queue_cancel', label: 'Cancelou fila', color: 'bg-[#C92532]' },
  { key: 'guide_open', label: 'Abriu guia de teoria', color: 'bg-[#1D773F]' },
  { key: 'share_open', label: 'Abriu modal de share', color: 'bg-[#F9D63B]' },
  { key: 'share_native', label: 'Share nativo (OS)', color: 'bg-[#1D773F]' },
  { key: 'share_download_png', label: 'Baixou PNG Stories', color: 'bg-[#2553C7]' },
  { key: 'share_copy_link', label: 'Copiou link', color: 'bg-[#6B5B95]' },
  { key: 'share_include_bot', label: 'Revelou identidade bot', color: 'bg-[#D97706]' },
  { key: 'guest_to_ranked', label: 'Convidado → Rank', color: 'bg-[#1B1916]' },
  { key: 'lab_started', label: 'Lab iniciado', color: 'bg-[#2553C7]' },
  { key: 'lab_completed', label: 'Lab concluído', color: 'bg-[#1D773F]' },
  { key: 'result_rendered', label: 'Tela final ok', color: 'bg-[#1D773F]' },
  { key: 'result_render_failed', label: 'Falha tela final', color: 'bg-[#C92532]' },
  { key: 'result_retry', label: 'Retry tela final', color: 'bg-[#D97706]' }
];

const KNOWN_BOTS = [
  'external_unverified',
  'ranked_pattern',
  'all_c',
  'all_b',
  'tft',
  'suspicious_tft',
  'two_tats',
  'grim',
  'pavlov',
  'random',
  'alternator',
  'joss',
  'generous_tft',
  'prober',
  'hard_prober',
  'davis',
  'firm_fair',
  'fool_once',
  'handshake',
  'reverse_grim',
  'spiteful_tft',
  'negation'
];

function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

const fmtSec = (ms: number) => `${(Number(ms || 0) / 1000).toFixed(2)}s`;

const heatColor = (pct: number | null) => {
  if (pct === null) return 'bg-[#EDE6D6] text-[#544E46]';
  if (pct >= 70) return 'bg-[#1D773F] text-white';
  if (pct >= 55) return 'bg-[#5BA474] text-white';
  if (pct >= 40) return 'bg-[#F9D63B] text-[#1B1916]';
  if (pct >= 25) return 'bg-[#E56B6F] text-white';
  return 'bg-[#C92532] text-white';
};

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  fbUser,
  onUnauthorized,
  onBackToGame
}) => {
  const [activeTab, setActiveTab] = useState<LabTab>('overview');
  const [querySubTab, setQuerySubTab] = useState<'sql' | 'filters'>('sql');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [querying, setQuerying] = useState(false);

  // Interactive query builder filters
  const [days, setDays] = useState('30');
  const [opponentKind, setOpponentKind] = useState('all');
  const [botId, setBotId] = useState('all');
  const [locale, setLocale] = useState('all');
  const [country, setCountry] = useState('all');
  const [deviceType, setDeviceType] = useState('all');
  const [timeBucket, setTimeBucket] = useState('all');
  const [endReason, setEndReason] = useState('all');
  const [minRounds, setMinRounds] = useState('');
  const [maxRounds, setMaxRounds] = useState('');
  const [limit, setLimit] = useState('50');

  const getToken = useCallback(async () => {
    try {
      return await fbUser.getIdToken();
    } catch {
      return null;
    }
  }, [fbUser]);

  const loadOverview = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      onUnauthorized();
      return;
    }
    setStatus('loading');
    try {
      const res = await fetch('/api/admin/analytics/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setOverview(await res.json());
      setStatus('ok');
    } catch {
      setStatus('error');
    }
  }, [getToken, onUnauthorized]);

  const runQuery = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setQuerying(true);
    try {
      const params = new URLSearchParams({
        days,
        opponentKind,
        botId,
        locale,
        country,
        deviceType,
        timeBucket,
        endReason,
        limit
      });
      if (minRounds) params.set('minRounds', minRounds);
      if (maxRounds) params.set('maxRounds', maxRounds);

      const res = await fetch(`/api/admin/analytics/query?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) setQueryResult(await res.json());
    } finally {
      setQuerying(false);
    }
  }, [
    getToken,
    onUnauthorized,
    days,
    opponentKind,
    botId,
    locale,
    country,
    deviceType,
    timeBucket,
    endReason,
    minRounds,
    maxRounds,
    limit
  ]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (status === 'ok' && activeTab === 'query' && querySubTab === 'filters' && !queryResult) runQuery();
  }, [status, activeTab, querySubTab, queryResult, runQuery]);

  const exportFile = (format: 'json' | 'csv') => {
    if (!queryResult) return;
    let content = '';
    let mime = 'application/json';
    if (format === 'json') {
      content = JSON.stringify(queryResult, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8';
      const header = [
        'schemaVersion',
        'mode',
        'isQa',
        'matchId',
        'finishedAt',
        'roundsCount',
        'durationSec',
        'socialEfficiencyPct',
        'endReason',
        'p1Id',
        'p2Id',
        'p1Handle',
        'p2Handle',
        'p1Score',
        'p2Score',
        'p1Source',
        'p2Source',
        'p1BotId',
        'p2BotId',
        'opponentKind',
        'p1Country',
        'p2Country',
        'p1Device',
        'p2Device',
        'p1LocalHour',
        'p2LocalHour',
        'turingGuess',
        'turingCorrect',
        'locales',
        'movesCompact'
      ].join(',');
      const lines = queryResult.rows.map((r) =>
        [
          r.schemaVersion ?? 1,
          r.mode ?? 'ranked',
          r.isQa ? '1' : '0',
          r.matchId,
          r.finishedAt,
          r.roundsCount,
          r.durationSec ?? '',
          r.socialEfficiencyPct ?? '',
          r.endReason,
          r.p1Id ?? '',
          r.p2Id ?? '',
          r.p1Handle,
          r.p2Handle,
          r.p1Score,
          r.p2Score,
          r.p1Source ?? '',
          r.p2Source ?? '',
          r.p1BotId ?? '',
          r.p2BotId ?? '',
          r.opponentKind,
          r.p1Country ?? '',
          r.p2Country ?? '',
          r.p1Device ?? '',
          r.p2Device ?? '',
          r.p1LocalHour ?? '',
          r.p2LocalHour ?? '',
          r.turingGuess ?? '',
          r.turingCorrect === null ? '' : r.turingCorrect ? '1' : '0',
          r.locales.join('|'),
          r.movesCompact
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      content = [header, ...lines].join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prisoners-dilemma-analytics.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (status === 'idle' || (status === 'loading' && !overview)) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-[#544E46]" />
      </div>
    );
  }

  const maxFunnel = overview
    ? Math.max(1, ...Object.values(overview.funnel || {}))
    : 1;

  const countryOptions = Array.from(
    new Set(['BR', 'PT', 'US', 'ES', 'FR', 'DE', 'JP', 'KR', 'CN', ...(overview?.byCountry.map((c) => c.country) || [])])
  );

  return (
    <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8 flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b-2 border-[#DDD4C2]">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBackToGame} className="pill-btn px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold">
            <ArrowLeft className="w-4 h-4" strokeWidth={2.25} />
            <span>Voltar ao jogo</span>
          </button>
          <div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[#1B1916] m-0 leading-none">
              Analytics Lab
            </h1>
            <p className="text-xs font-medium text-[#544E46] mt-1 mb-0">
              Telemetria comportamental anônima · Zero PII · LGPD-safe
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadOverview();
            if (activeTab === 'query') runQuery();
          }}
          className="pill-btn px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${status === 'loading' ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </header>

      {/* Tabs */}
      <nav className="flex flex-wrap gap-2" aria-label="Analytics sections">
        {[
          { id: 'overview' as LabTab, label: 'Visão Geral & Viralidade', icon: Activity },
          { id: 'geo' as LabTab, label: 'Geografia & Horários', icon: Globe },
          { id: 'behavior' as LabTab, label: 'Laboratório Comportamental', icon: FlaskConical },
          { id: 'query' as LabTab, label: 'SQL & Query Builder', icon: Database }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1B1916] text-[#F9D63B] border-[#1B1916]'
                  : 'bg-[#FFFDF8] text-[#1B1916] border-[#DDD4C2] hover:bg-[#EFE7D8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={2.25} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {status === 'error' && (
        <div className="surface-card p-6 text-center text-sm font-bold text-[#C92532]">
          Erro ao carregar analytics. Tente atualizar.
        </div>
      )}

      {overview && activeTab === 'overview' && (
        <div className="flex flex-col gap-5">
          {/* Executive KPI Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 lg:gap-4">
            {[
              {
                label: 'Partidas',
                value: overview.totals.matches,
                sub: `${overview.totals.rounds} rod · méd ${overview.totals.avgRoundsPerMatch} · ${overview.totals.avgDurationSec}s`,
                icon: Activity
              },
              {
                label: 'Jogadores Rank',
                value: overview.totals.registeredPlayers,
                sub: `${overview.totals.qualifiedPatterns} padrões qualif.`,
                icon: Users
              },
              {
                label: 'Cooperação Geral',
                value: `${overview.totals.coopPct}%`,
                sub: `R1: ${overview.totals.r1CoopPct}% · Efic. social: ${overview.totals.socialEfficiencyPct}%`,
                icon: Brain
              },
              {
                label: 'Turing Accuracy',
                value: `${overview.totals.turingAccuracyPct}%`,
                sub: `${overview.totals.turingCorrect}/${overview.totals.turingTotal} verif. · ${overview.totals.turingUnknownTotal || 0} unknown · ${fmtSec(overview.totals.avgTuringDecisionMs)}`,
                icon: Clock
              }
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="ink-card p-4 bg-[#FFFDF8] flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#544E46]">
                    <span>{kpi.label}</span>
                    <Icon className="w-4 h-4 text-[#1B1916]" strokeWidth={2.25} />
                  </div>
                  <div className="font-mono-num text-2xl lg:text-3xl font-bold text-[#1B1916] mt-1">{kpi.value}</div>
                  <div className="text-[11px] font-semibold text-[#544E46]">{kpi.sub}</div>
                </div>
              );
            })}
          </section>

          {/* Decision Speed + Viral Funnel */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-3">
              <h2 className="font-display text-lg font-bold text-[#1B1916] m-0">Tempo de Decisão por Contexto</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                {[
                  { label: 'Cooperar', value: fmtSec(overview.totals.coopDecisionMs), tone: 'bg-[#E6F4EB] border-[#1D773F]/30 text-[#1D773F]' },
                  { label: 'Trair', value: fmtSec(overview.totals.betrayDecisionMs), tone: 'bg-[#FCE8EA] border-[#C92532]/30 text-[#A51D28]' },
                  { label: 'Rodada 1', value: fmtSec(overview.totals.r1DecisionMs), tone: 'bg-[#EFE7D8] border-[#1B1916]/15 text-[#544E46]' },
                  { label: 'Pós-Traição', value: fmtSec(overview.totals.afterBetrayedMs), tone: 'bg-[#FCE8EA] border-[#C92532]/20 text-[#A51D28]' },
                  { label: 'Pós-Coop', value: fmtSec(overview.totals.afterCoopMs), tone: 'bg-[#E6F4EB] border-[#1D773F]/20 text-[#1D773F]' },
                  { label: 'Palpite Turing', value: fmtSec(overview.totals.avgTuringDecisionMs), tone: 'bg-[#E5EFF7] border-[#2553C7]/20 text-[#2553C7]' }
                ].map((c) => (
                  <div key={c.label} className={`rounded-xl border p-3 ${c.tone}`}>
                    <div className="text-[10px] font-bold uppercase">{c.label}</div>
                    <div className="font-mono-num text-lg font-bold text-[#1B1916] mt-0.5">{c.value}</div>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[#EDE6D6] flex flex-wrap justify-between gap-3 text-xs font-mono-num text-[#544E46]">
                <span>Sockets: <strong className="text-[#1B1916]">{overview.live.connectedSockets}</strong></span>
                <span>Ao vivo: <strong className="text-[#1B1916]">{overview.live.activeMatches}</strong></span>
                <span>Fila: <strong className="text-[#1B1916]">{overview.live.queuedClients}</strong></span>
                <span>Gap méd: <strong className="text-[#1B1916]">{overview.totals.avgScoreGap}</strong></span>
              </div>
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#1B1916]" strokeWidth={2.25} />
                <h2 className="font-display text-lg font-bold text-[#1B1916] m-0">Funil de Viralidade &amp; Conversão</h2>
              </div>
              <div className="flex flex-col gap-2">
                {FUNNEL_LABELS.map((item) => {
                  const val = overview.funnel[item.key] || 0;
                  const pct = Math.round((val / maxFunnel) * 100);
                  return (
                    <div key={item.key} className="flex items-center gap-2.5 text-xs">
                      <span className="w-40 shrink-0 font-bold text-[#544E46] truncate">{item.label}</span>
                      <div className="flex-1 h-4 bg-[#EDE6D6] rounded-full overflow-hidden border border-[#DDD4C2]">
                        <div className={`h-full ${item.color}`} style={{ width: val > 0 ? `${Math.max(4, pct)}%` : '0%' }} />
                      </div>
                      <span className="w-10 text-right font-mono-num font-bold text-[#1B1916]">{val}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 14d trend + Traffic + Locales/Archetypes */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Tendência 14 dias</h2>
              <div className="grid grid-cols-14 gap-1 items-end h-24">
                {overview.daily.map((d) => {
                  const maxM = Math.max(1, ...overview.daily.map((x) => x.matches));
                  const pct = Math.round((d.matches / maxM) * 100);
                  return (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.matches}p · coop ${d.coopPct ?? '—'}%`}
                      className="h-full flex items-end"
                    >
                      <div
                        className="w-full rounded-t bg-[#F9D63B] border border-[#1B1916]"
                        style={{ height: d.matches > 0 ? `${Math.max(12, pct)}%` : '3px' }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] font-mono-num text-[#544E46] mt-1.5">
                <span>{overview.daily[0]?.date.slice(5)}</span>
                <span>{overview.daily[overview.daily.length - 1]?.date.slice(5)}</span>
              </div>
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Tráfego (Referrer &amp; UTM)</h2>
              {overview.referrers.length === 0 && overview.utmSources.length === 0 ? (
                <p className="text-xs text-[#544E46] m-0">Sem dados ainda.</p>
              ) : (
                <div className="flex flex-col gap-2 text-xs font-mono-num">
                  {overview.referrers.slice(0, 5).map((r) => (
                    <div key={r.domain} className="flex justify-between">
                      <span className="truncate text-[#544E46]">{r.domain}</span>
                      <strong className="text-[#1B1916]">{r.matches}p</strong>
                    </div>
                  ))}
                  {overview.utmSources.length > 0 && (
                    <div className="pt-2 mt-1 border-t border-[#EDE6D6] flex flex-wrap gap-1.5">
                      {overview.utmSources.map((u) => (
                        <span key={u.source} className="px-2 py-0.5 rounded-full bg-[#F9D63B]/40 border border-[#1B1916]/20 text-[10px] font-bold text-[#1B1916]">
                          utm:{u.source} ({u.matches}p/{u.events}ev)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Idiomas &amp; Arquétipos</h2>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {Object.entries(overview.locales).map(([loc, cnt]) => (
                  <span key={loc} className="font-mono-num text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E5EFF7] border border-[#1B1916]/20 text-[#1B1916]">
                    {loc.toUpperCase()}: {cnt}
                  </span>
                ))}
                {Object.keys(overview.locales).length === 0 && <span className="text-xs text-[#544E46]">—</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(overview.archetypes).map(([arch, cnt]) => (
                  <span key={arch} className="font-mono-num text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFE7D8] border border-[#1B1916]/20 text-[#1B1916]">
                    {arch}: {cnt}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {overview && activeTab === 'geo' && (
        <div className="flex flex-col gap-5">
          {/* 24h Local Hour Cooperation Heatmap */}
          <section className="surface-card p-5 bg-[#FFFDF8]">
            <h2 className="font-display text-lg font-bold text-[#1B1916] mt-0 mb-1">
              Mapa de Calor por Hora Local (00h–23h)
            </h2>
            <p className="text-xs font-medium text-[#544E46] mt-0 mb-3">
              Cooperação média no horário local do jogador (derivado do fuso, sem GPS nem IP).
            </p>
            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-12 gap-1.5">
              {overview.byLocalHour.map((h) => (
                <div
                  key={h.hour}
                  title={`${String(h.hour).padStart(2, '0')}h: ${h.matches}p · coop ${h.coopPct ?? '—'}%`}
                  className={`rounded-xl border border-[#1B1916]/15 p-2 text-center font-mono-num ${heatColor(h.coopPct)}`}
                >
                  <div className="text-[10px] font-bold opacity-85">{String(h.hour).padStart(2, '0')}h</div>
                  <div className="text-xs font-extrabold">{h.coopPct !== null ? `${h.coopPct}%` : '—'}</div>
                  <div className="text-[9px] opacity-80">{h.matches}p</div>
                </div>
              ))}
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Countries */}
            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Países (Coop% &amp; R1)</h2>
              {overview.byCountry.length === 0 ? (
                <p className="text-xs text-[#544E46] m-0">Sem dados ainda.</p>
              ) : (
                <table className="w-full text-left text-xs font-mono-num border-collapse">
                  <thead className="text-[#544E46] border-b border-[#DDD4C2]">
                    <tr>
                      <th className="py-1.5">País</th>
                      <th className="py-1.5 text-right">Part.</th>
                      <th className="py-1.5 text-right">Coop</th>
                      <th className="py-1.5 text-right">R1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D6]">
                    {overview.byCountry.map((c) => (
                      <tr key={c.country}>
                        <td className="py-1.5 font-bold text-[#1B1916]">{c.country}</td>
                        <td className="py-1.5 text-right">{c.matches}</td>
                        <td className="py-1.5 text-right font-bold text-[#1D773F]">{c.coopPct}%</td>
                        <td className="py-1.5 text-right text-[#544E46]">{c.r1CoopPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Regions (incl. BR-SE, BR-NE, BR-N, BR-CO) */}
            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Macrorregiões / Fusos</h2>
              {overview.byRegion.length === 0 ? (
                <p className="text-xs text-[#544E46] m-0">Sem dados ainda.</p>
              ) : (
                <table className="w-full text-left text-xs font-mono-num border-collapse">
                  <thead className="text-[#544E46] border-b border-[#DDD4C2]">
                    <tr>
                      <th className="py-1.5">Região</th>
                      <th className="py-1.5 text-right">Part.</th>
                      <th className="py-1.5 text-right">Coop</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D6]">
                    {overview.byRegion.map((r) => (
                      <tr key={r.region}>
                        <td className="py-1.5 font-bold text-[#1B1916]">{r.region}</td>
                        <td className="py-1.5 text-right">{r.matches}</td>
                        <td className="py-1.5 text-right font-bold text-[#1D773F]">{r.coopPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Devices & OS */}
            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#1B1916]" strokeWidth={2.25} />
                <h2 className="font-display text-base font-bold text-[#1B1916] m-0">Dispositivo &amp; Tempo de resposta</h2>
              </div>
              {overview.byDevice.length === 0 ? (
                <p className="text-xs text-[#544E46] m-0">Sem dados ainda.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {overview.byDevice.map((d) => (
                    <div key={d.device} className="rounded-xl bg-[#FAF6EC] border border-[#DDD4C2] p-2.5 text-xs font-mono-num">
                      <div className="flex justify-between font-bold text-[#1B1916]">
                        <span>{DEVICE_LABELS[d.device] || d.device}</span>
                        <span>{d.matches}p · Coop {d.coopPct}%</span>
                      </div>
                      <div className="text-[11px] text-[#544E46] mt-0.5">
                        Rápido (&lt;1.2s): <strong>{d.impulsivePct}%</strong> · Lento (≥4s): <strong>{d.deliberativePct}%</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#EDE6D6]">
                {overview.byOs.map((o) => (
                  <span key={o.os} className="font-mono-num text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFE7D8] border border-[#1B1916]/20 text-[#1B1916]">
                    {o.os}: {o.matches}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {overview && activeTab === 'behavior' && (
        <div className="flex flex-col gap-5">
          {/* 2x2 Markov + Carryover + Advanced Behavioral Metrics */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-1">Matriz de Markov P(C | anterior)</h2>
              <p className="text-[11px] text-[#544E46] mt-0 mb-3">Probabilidade do humano cooperar dado o par anterior (Você, Outro).</p>
              <div className="grid grid-cols-2 gap-2.5 text-center font-mono-num">
                {[
                  { label: 'P(C | CC)', pct: overview.markov.pC_CC, n: overview.markov.ccT, bg: 'bg-[#E6F4EB]' },
                  { label: 'P(C | CB)', pct: overview.markov.pC_CB, n: overview.markov.cbT, bg: 'bg-[#FFF5D6]' },
                  { label: 'P(C | BC)', pct: overview.markov.pC_BC, n: overview.markov.bcT, bg: 'bg-[#E5EFF7]' },
                  { label: 'P(C | BB)', pct: overview.markov.pC_BB, n: overview.markov.bbT, bg: 'bg-[#FCE8EA]' }
                ].map((cell) => (
                  <div key={cell.label} className={`rounded-xl border border-[#1B1916]/20 p-3 ${cell.bg}`}>
                    <div className="text-[10px] font-bold text-[#544E46]">{cell.label}</div>
                    <div className="text-2xl font-extrabold text-[#1B1916] mt-0.5">{cell.pct}%</div>
                    <div className="text-[10px] text-[#544E46]">n = {cell.n}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-3">
              <h2 className="font-display text-base font-bold text-[#1B1916] m-0">Efeito Ressaca (Carryover)</h2>
              <p className="text-[11px] text-[#544E46] m-0">
                Cooperação na R1 da partida seguinte (memória efêmera da aba, zero cookie).
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-center font-mono-num">
                <div className="rounded-xl bg-[#FCE8EA] border border-[#C92532]/25 p-3">
                  <div className="text-[10px] font-bold text-[#A51D28]">Após Traição</div>
                  <div className="text-2xl font-extrabold text-[#1B1916] mt-0.5">
                    {overview.carryover.r1CoopAfterBetrayedPct}%
                  </div>
                  <div className="text-[10px] text-[#544E46]">n = {overview.carryover.r1CoopAfterBetrayedTotal}</div>
                </div>
                <div className="rounded-xl bg-[#E6F4EB] border border-[#1D773F]/25 p-3">
                  <div className="text-[10px] font-bold text-[#1D773F]">Após Coop</div>
                  <div className="text-2xl font-extrabold text-[#1B1916] mt-0.5">
                    {overview.carryover.r1CoopCleanPct}%
                  </div>
                  <div className="text-[10px] text-[#544E46]">n = {overview.carryover.r1CoopCleanTotal}</div>
                </div>
              </div>
              <div className="pt-2 border-t border-[#EDE6D6] grid grid-cols-2 gap-2 text-xs font-mono-num text-[#544E46]">
                <div>Rápido (&lt;1.2s): <strong className="text-[#1B1916]">{overview.totals.impulsivePct}%</strong></div>
                <div>Lento (≥4s): <strong className="text-[#1B1916]">{overview.totals.deliberativePct}%</strong></div>
              </div>
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-2.5">
              <h2 className="font-display text-base font-bold text-[#1B1916] m-0">Dinâmica de Conflito &amp; Perdão</h2>
              <div className="flex flex-col gap-2 text-xs font-mono-num">
                {[
                  { label: 'Retaliação (após B)', value: `${overview.totals.retaliatePct}%` },
                  { label: 'Perdão imediato (após B)', value: `${overview.totals.forgivePct}%` },
                  { label: 'Latência média perdão', value: `${overview.totals.avgForgiveLatency} rod` },
                  { label: 'Maior espiral BB (méd)', value: `${overview.totals.avgMaxBBStreak} rod` },
                  { label: 'Sondagem pós-CC (B)', value: `${overview.totals.probeRatePct}%` },
                  { label: 'Eficiência social', value: `${overview.totals.socialEfficiencyPct}%` }
                ].map((row) => (
                  <div key={row.label} className="flex justify-between py-1 border-b border-[#EDE6D6] last:border-0">
                    <span className="text-[#544E46]">{row.label}</span>
                    <strong className="text-[#1B1916]">{row.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Round-Bucket Trust Decay */}
          <section className="surface-card p-5 bg-[#FFFDF8]">
            <h2 className="font-display text-lg font-bold text-[#1B1916] mt-0 mb-3">
              Curva de Cooperação por Faixa de Rodada
            </h2>
            <div className="grid grid-cols-8 gap-2 items-end h-36 pt-4">
              {overview.roundBuckets.map((b) => (
                <div key={b.bucket} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="font-mono-num text-[10px] font-bold text-[#1B1916]">
                    {b.total > 0 ? `${b.coopPct}%` : '—'}
                  </span>
                  <div className="w-full max-w-[48px] h-24 bg-[#EDE6D6] rounded-lg overflow-hidden flex items-end border border-[#DDD4C2]">
                    <div className="w-full bg-[#1D773F] transition-all" style={{ height: `${b.coopPct}%` }} />
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-[#544E46]">
                    {BUCKET_LABELS[b.bucket] || b.bucket}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Turing Confusion & Attribution Bias */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="surface-card p-5 bg-[#FFFDF8]">
              <h2 className="font-display text-base font-bold text-[#1B1916] mt-0 mb-2.5">Turing por Estratégia / Bot</h2>
              {overview.turingByBot.length === 0 ? (
                <p className="text-xs text-[#544E46] m-0">Nenhum palpite registrado ainda.</p>
              ) : (
                <table className="w-full text-left text-xs font-mono-num border-collapse">
                  <thead className="text-[#544E46] border-b border-[#DDD4C2]">
                    <tr>
                      <th className="py-1.5">Oponente</th>
                      <th className="py-1.5 text-right">n</th>
                      <th className="py-1.5 text-right">Disse Humano</th>
                      <th className="py-1.5 text-right">Acerto</th>
                      <th className="py-1.5 text-right">Tempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D6]">
                    {overview.turingByBot.map((b) => (
                      <tr key={b.id}>
                        <td className="py-1.5 font-bold text-[#1B1916]">{b.id}</td>
                        <td className="py-1.5 text-right">{b.total}</td>
                        <td className="py-1.5 text-right">{b.guessedHumanPct}%</td>
                        <td className="py-1.5 text-right font-bold text-[#1D773F]">{b.accuracyPct}%</td>
                        <td className="py-1.5 text-right text-[#544E46]">{fmtSec(b.avgDecisionMs)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="surface-card p-5 bg-[#FFFDF8] flex flex-col gap-3">
              <h2 className="font-display text-base font-bold text-[#1B1916] m-0">Viés de Atribuição Humana</h2>
              <p className="text-[11px] text-[#544E46] m-0">
                O quanto o oponente cooperou quando o jogador achou que era Humano vs Bot.
              </p>
              <div className="grid grid-cols-2 gap-3 text-center font-mono-num">
                <div className="rounded-xl bg-[#E5EFF7] border border-[#2553C7]/25 p-3">
                  <div className="text-[10px] font-bold text-[#2553C7]">Disse "Humano"</div>
                  <div className="text-2xl font-extrabold text-[#1B1916] mt-0.5">
                    {overview.attributionBias.oppCoopWhenGuessedHumanPct}%
                  </div>
                  <div className="text-[10px] text-[#544E46]">coop oponente (n={overview.attributionBias.guessedHumanN})</div>
                </div>
                <div className="rounded-xl bg-[#EFE7D8] border border-[#1B1916]/20 p-3">
                  <div className="text-[10px] font-bold text-[#544E46]">Disse "Bot"</div>
                  <div className="text-2xl font-extrabold text-[#1B1916] mt-0.5">
                    {overview.attributionBias.oppCoopWhenGuessedBotPct}%
                  </div>
                  <div className="text-[10px] text-[#544E46]">coop oponente (n={overview.attributionBias.guessedBotN})</div>
                </div>
              </div>
              {overview.botStats.length > 0 && (
                <div className="pt-2 border-t border-[#EDE6D6]">
                  <div className="text-[10px] font-bold uppercase text-[#544E46] mb-1.5">Desempenho vs Bots</div>
                  <div className="flex flex-col gap-1 text-xs font-mono-num">
                    {overview.botStats.slice(0, 6).map((b) => (
                      <div key={b.id} className="flex justify-between">
                        <span className="font-bold text-[#1B1916] truncate">{b.id}</span>
                        <span className="text-[#544E46]">{b.matches}p · {b.avgPlayerPtsPerRd} vs {b.avgOppPtsPerRd}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {overview && activeTab === 'query' && (
        <section className="ink-card p-5 bg-[#FFFDF8] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE6D6] pb-3">
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#EDE6D6] border border-[#DDD4C2]">
              <button
                type="button"
                onClick={() => setQuerySubTab('sql')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  querySubTab === 'sql'
                    ? 'bg-[#FFFDF8] text-[#1B1916] shadow-[0_2px_0_rgba(27,25,22,0.12)]'
                    : 'text-[#544E46] hover:text-[#1B1916]'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Console SQL &amp; Gráficos</span>
              </button>
              <button
                type="button"
                onClick={() => setQuerySubTab('filters')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  querySubTab === 'filters'
                    ? 'bg-[#FFFDF8] text-[#1B1916] shadow-[0_2px_0_rgba(27,25,22,0.12)]'
                    : 'text-[#544E46] hover:text-[#1B1916]'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filtros Rápidos</span>
              </button>
            </div>

            {querySubTab === 'filters' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!queryResult}
                  onClick={() => exportFile('csv')}
                  className="pill-btn px-3 h-8 flex items-center gap-1.5 text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  disabled={!queryResult}
                  onClick={() => exportFile('json')}
                  className="pill-btn px-3 h-8 flex items-center gap-1.5 text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> JSON
                </button>
              </div>
            )}
          </div>

          {querySubTab === 'sql' ? (
            <SqlWorkbench fbUser={fbUser} onUnauthorized={onUnauthorized} />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#1B1916]" strokeWidth={2.25} />
                <h2 className="font-display text-lg font-bold text-[#1B1916] m-0">Filtros Rápidos de Partidas</h2>
              </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Período
              <select value={days} onChange={(e) => setDays(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="0">Tudo</option>
                <option value="1">24h</option>
                <option value="7">7 dias</option>
                <option value="30">30 dias</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Oponente
              <select value={opponentKind} onChange={(e) => setOpponentKind(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                <option value="real_human">Humano</option>
                <option value="ranked_pattern">Padrão</option>
                <option value="bot">Bot clássico</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Estratégia / Bot
              <select value={botId} onChange={(e) => setBotId(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todas</option>
                {KNOWN_BOTS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              País
              <select value={country} onChange={(e) => setCountry(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                {countryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Dispositivo
              <select value={deviceType} onChange={(e) => setDeviceType(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                <option value="mobile">Mobile</option>
                <option value="tablet">Tablet</option>
                <option value="desktop">Desktop</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Turno local
              <select value={timeBucket} onChange={(e) => setTimeBucket(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                <option value="night">Madrugada (00–05h)</option>
                <option value="morning">Manhã (06–11h)</option>
                <option value="afternoon">Tarde (12–17h)</option>
                <option value="evening">Noite (18–23h)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Idioma
              <select value={locale} onChange={(e) => setLocale(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                {['pt', 'en', 'es', 'fr', 'de', 'ja', 'ko', 'zh'].map((l) => (
                  <option key={l} value={l}>{l.toUpperCase()}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Fim
              <select value={endReason} onChange={(e) => setEndReason(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="all">Todos</option>
                <option value="surprise">Surpresa</option>
                <option value="wo_inactivity">W.O. inativo</option>
                <option value="wo_disconnect_win">W.O. queda</option>
                <option value="cancelled_disconnect">Anulada</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Min rod.
              <input type="number" min={0} value={minRounds} onChange={(e) => setMinRounds(e.target.value)} placeholder="0" className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2.5 py-1.5 text-[#1B1916] font-mono-num font-bold" />
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Max rod.
              <input type="number" min={0} value={maxRounds} onChange={(e) => setMaxRounds(e.target.value)} placeholder="∞" className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2.5 py-1.5 text-[#1B1916] font-mono-num font-bold" />
            </label>

            <label className="flex flex-col gap-1 font-bold text-[#544E46]">
              Limite
              <select value={limit} onChange={(e) => setLimit(e.target.value)} className="bg-white border-2 border-[#DDD4C2] rounded-xl px-2 py-1.5 text-[#1B1916] font-bold">
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="200">200</option>
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                disabled={querying}
                onClick={runQuery}
                className="play-btn w-full bg-[#1D773F] text-white h-[36px] text-xs font-extrabold"
              >
                {querying ? 'Buscando...' : 'Executar'}
              </button>
            </div>
          </div>

          {queryResult && (
            <>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num px-3 py-2 rounded-xl bg-[#F6F2E7] border border-[#DDD4C2]">
                <span><strong>{queryResult.rowsReturned ?? queryResult.rows.length}</strong> / <strong>{queryResult.totalMatched}</strong> partidas</span>
                <span>Méd rodadas: <strong>{queryResult.summary.avgRounds}</strong></span>
                <span>Coop humana: <strong>{queryResult.summary.coopPct}%</strong></span>
                <span>P1/P2 pts/rd: <strong>{queryResult.summary.avgP1PtsPerRd} / {queryResult.summary.avgP2PtsPerRd}</strong></span>
              </div>

              <div className="overflow-x-auto border border-[#DDD4C2] rounded-xl">
                <table className="w-full text-left text-xs font-mono-num border-collapse">
                  <thead className="bg-[#EDE6D6] text-[#1B1916]">
                    <tr>
                      <th className="px-2.5 py-2">Data</th>
                      <th className="px-2.5 py-2">P1 vs P2</th>
                      <th className="px-2.5 py-2">Placar</th>
                      <th className="px-2.5 py-2">Rod</th>
                      <th className="px-2.5 py-2">Dur.</th>
                      <th className="px-2.5 py-2">Efic.</th>
                      <th className="px-2.5 py-2">Disp. P1/P2</th>
                      <th className="px-2.5 py-2">Origem / Bot</th>
                      <th className="px-2.5 py-2">Turing</th>
                      <th className="px-2.5 py-2">Sequência</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D6] bg-white">
                    {queryResult.rows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-3 py-6 text-center text-[#544E46]">
                          Nenhuma partida encontrada para este filtro.
                        </td>
                      </tr>
                    ) : (
                      queryResult.rows.map((r) => (
                        <tr key={r.matchId} className="hover:bg-[#FAF6EC]">
                          <td className="px-2.5 py-2 whitespace-nowrap text-[#544E46]">
                            {r.finishedAt ? r.finishedAt.slice(5, 16).replace('T', ' ') : '—'}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap font-bold">
                            {r.p1Handle} vs {r.p2Handle}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap">{r.p1Score}–{r.p2Score}</td>
                          <td className="px-2.5 py-2">{r.roundsCount}</td>
                          <td className="px-2.5 py-2 whitespace-nowrap text-[#544E46]">
                            {r.durationSec !== null ? `${r.durationSec}s` : '—'}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap">
                            {r.socialEfficiencyPct !== null ? `${r.socialEfficiencyPct}%` : '—'}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap text-[#544E46]">
                            {r.p1Device || '—'} / {r.p2Device || '—'}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap">
                            {r.botId || r.p2Source || r.opponentKind}
                          </td>
                          <td className="px-2.5 py-2 whitespace-nowrap">
                            {r.turingGuess ? (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  r.turingCorrect === null
                                    ? 'bg-[#EDE6D6] text-[#544E46]'
                                    : r.turingCorrect
                                      ? 'bg-[#E6F4EB] text-[#1D773F]'
                                      : 'bg-[#FCE8EA] text-[#A51D28]'
                                }`}
                              >
                                {r.turingGuess === 'human' ? 'Hum' : 'Bot'}{' '}
                                {r.turingCorrect === null ? '?' : r.turingCorrect ? '✓' : '✗'}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-2.5 py-2 max-w-[200px] truncate text-[#544E46]" title={r.movesCompact}>
                            {r.movesCompact}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
            </>
          )}
        </section>
      )}
    </div>
  );
};

export default AnalyticsDashboard;
