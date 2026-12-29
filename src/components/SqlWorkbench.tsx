import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  RefreshCw,
  Database,
  Download,
  BarChart3,
  TrendingUp,
  PieChart,
  ScatterChart,
  Table2,
  AlignLeft,
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  Sparkles,
  AlertCircle,
  Image as ImageIcon
} from 'lucide-react';
import type { FirebaseUser } from '../firebase';

interface SchemaTable {
  name: string;
  rowCount: number;
  columns: Array<{ name: string; type: string }>;
}

interface SqlResult {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
  executionMs: number;
  snapshotAt: string;
}

type ChartType = 'bar' | 'hbar' | 'line' | 'scatter' | 'donut' | 'table';

const CHART_COLORS = ['#1D773F', '#2553C7', '#C92532', '#D99B00', '#6E4AC9', '#0F766E'];

const SQL_PRESETS: Array<{ id: string; label: string; chart: ChartType; sql: string }> = [
  {
    id: 'coop_country',
    label: 'Cooperação por País',
    chart: 'bar',
    sql: `SELECT
  p1_country AS pais,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct,
  ROUND(AVG(p1_avg), 2) AS media_pts_rd
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0
GROUP BY p1_country
ORDER BY partidas DESC;`
  },
  {
    id: 'vs_bots',
    label: 'Desempenho vs Bots',
    chart: 'hbar',
    sql: `SELECT
  p2_bot_id AS bot,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_avg), 2) AS pts_jogador,
  ROUND(AVG(p2_avg), 2) AS pts_bot,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct
FROM matches
WHERE is_qa = 0 AND p2_source = 'internal_bot' AND p2_bot_id IS NOT NULL
GROUP BY p2_bot_id
ORDER BY pts_jogador DESC;`
  },
  {
    id: 'round_decay',
    label: 'Decaimento por Rodada',
    chart: 'line',
    sql: `SELECT
  round_num AS rodada,
  COUNT(*) AS n,
  ROUND(AVG(CASE WHEN p1_move = 'C' THEN 100.0 ELSE 0.0 END), 1) AS coop_pct,
  ROUND(AVG(p1_decision_ms) / 1000.0, 2) AS seg_decisao
FROM rounds r
JOIN matches m ON m.match_id = r.match_id
WHERE m.is_qa = 0 AND m.p1_is_bot = 0 AND r.p1_decision_kind = 'manual'
GROUP BY round_num
ORDER BY round_num ASC;`
  },
  {
    id: 'markov',
    label: 'Matriz de Markov',
    chart: 'bar',
    sql: `SELECT
  prev_outcome AS estado_anterior,
  COUNT(*) AS transicoes,
  ROUND(AVG(CASE WHEN p1_move = 'C' THEN 100.0 ELSE 0.0 END), 1) AS prob_coop_pct,
  ROUND(AVG(p1_decision_ms) / 1000.0, 2) AS seg_medio
FROM rounds r
JOIN matches m ON m.match_id = r.match_id
WHERE m.is_qa = 0 AND m.p1_is_bot = 0
  AND r.prev_outcome IS NOT NULL
  AND r.p1_decision_kind = 'manual'
GROUP BY prev_outcome
ORDER BY prev_outcome;`
  },
  {
    id: 'by_hour',
    label: 'Cooperação por Hora Local',
    chart: 'line',
    sql: `SELECT
  p1_local_hour AS hora,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0 AND p1_local_hour IS NOT NULL
GROUP BY p1_local_hour
ORDER BY hora ASC;`
  },
  {
    id: 'device',
    label: 'Mobile vs Desktop',
    chart: 'bar',
    sql: `SELECT
  COALESCE(p1_device, 'unknown') AS dispositivo,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct,
  ROUND(AVG(p1_avg), 2) AS media_pts_rd,
  ROUND(AVG(duration_sec), 1) AS duracao_seg
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0
GROUP BY dispositivo
ORDER BY partidas DESC;`
  },
  {
    id: 'top_players',
    label: 'Top Jogadores',
    chart: 'hbar',
    sql: `SELECT
  handle,
  ranked_matches AS partidas,
  ranked_avg AS media_exata,
  bayesian_score AS score_bayes,
  ROUND(coop_rate * 100, 1) AS coop_pct,
  ROUND(retaliate_rate * 100, 1) AS retal_pct,
  ROUND(forgive_rate * 100, 1) AS perdao_pct
FROM players
ORDER BY bayesian_score DESC
LIMIT 20;`
  },
  {
    id: 'turing_by_opp',
    label: 'Turing por Oponente',
    chart: 'bar',
    sql: `SELECT
  COALESCE(p2_bot_id, p1_opponent_kind) AS oponente,
  COUNT(*) AS palpites,
  ROUND(AVG(CASE WHEN turing_guess = 'human' THEN 100.0 ELSE 0.0 END), 1) AS achou_humano_pct,
  ROUND(AVG(CASE WHEN turing_correct = 1 THEN 100.0 WHEN turing_correct = 0 THEN 0.0 END), 1) AS acerto_verif_pct
FROM matches
WHERE is_qa = 0 AND turing_guess IS NOT NULL
GROUP BY oponente
ORDER BY palpites DESC;`
  },
  {
    id: 'os_browser',
    label: 'OS & Navegador',
    chart: 'bar',
    sql: `SELECT
  COALESCE(p1_os, 'Other') AS os,
  COALESCE(p1_browser, 'Other') AS navegador,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct,
  ROUND(AVG(avg_round_ms) / 1000.0, 2) AS seg_rodada
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0
GROUP BY os, navegador
ORDER BY partidas DESC;`
  },
  {
    id: 'carryover',
    label: 'Carryover Pós-Traição',
    chart: 'bar',
    sql: `SELECT
  CASE
    WHEN p1_matches_in_session = 0 THEN '1a partida na aba'
    WHEN p1_prev_betrayed = 1 THEN 'Apos traicao anterior'
    ELSE 'Apos partida tranquila'
  END AS contexto_sessao,
  COUNT(*) AS partidas,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct,
  ROUND(AVG(p1_avg), 2) AS media_pts
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0 AND p1_matches_in_session IS NOT NULL
GROUP BY contexto_sessao
ORDER BY partidas DESC;`
  },
  {
    id: 'bot_turing',
    label: 'Engodo Turing por Bot',
    chart: 'hbar',
    sql: `SELECT
  p2_bot_id AS bot,
  COUNT(*) AS partidas,
  SUM(CASE WHEN turing_guess IS NOT NULL THEN 1 ELSE 0 END) AS palpites,
  ROUND(AVG(CASE WHEN turing_guess = 'human' THEN 100.0 WHEN turing_guess = 'bot' THEN 0.0 END), 1) AS enganou_humano_pct,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct
FROM matches
WHERE is_qa = 0 AND p2_source = 'internal_bot' AND p2_bot_id IS NOT NULL
GROUP BY p2_bot_id
ORDER BY enganou_humano_pct DESC, palpites DESC;`
  },
  {
    id: 'landing_funnel',
    label: 'Origem, Rota & Fila',
    chart: 'bar',
    sql: `SELECT
  COALESCE(p1_referrer, 'direct') AS origem,
  COALESCE(p1_landing_path, '/') AS rota,
  COUNT(*) AS partidas,
  ROUND(AVG(queue_wait_ms), 0) AS fila_media_ms,
  ROUND(AVG(p1_coop_rate) * 100, 1) AS coop_pct
FROM matches
WHERE is_qa = 0 AND p1_is_bot = 0
GROUP BY origem, rota
ORDER BY partidas DESC;`
  }
];

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isNumericValue(v: unknown): boolean {
  if (typeof v === 'number' && Number.isFinite(v)) return true;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return true;
  return false;
}

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return v.toLocaleString('pt-BR');
    return v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  }
  return String(v);
}

function shortLabel(v: unknown, max = 14): string {
  const s = v === null || v === undefined ? 'null' : String(v);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

interface SqlWorkbenchProps {
  fbUser: FirebaseUser;
  onUnauthorized: () => void;
}

export const SqlWorkbench: React.FC<SqlWorkbenchProps> = ({ fbUser, onUnauthorized }) => {
  const [sql, setSql] = useState<string>(SQL_PRESETS[0].sql);
  const [schema, setSchema] = useState<SchemaTable[]>([]);
  const [snapshotAt, setSnapshotAt] = useState<string | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({
    matches: true,
    rounds: true,
    players: false,
    daily_stats: false,
    events: false
  });

  const [result, setResult] = useState<SqlResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [chartType, setChartType] = useState<ChartType>('bar');
  const [xCol, setXCol] = useState<string>('');
  const [yCols, setYCols] = useState<string[]>([]);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [tooltip, setTooltip] = useState<{ x: number; y: number; title: string; lines: Array<{ label: string; value: string; color: string }> } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const initialRanRef = useRef(false);

  const loadSchema = useCallback(
    async (refresh = false) => {
      setSchemaLoading(true);
      try {
        const token = await fbUser.getIdToken();
        const res = await fetch(`/api/admin/analytics/sql/schema${refresh ? '?refresh=1' : ''}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized();
          return;
        }
        if (res.ok) {
          const json = await res.json();
          setSchema(json.tables || []);
          setSnapshotAt(json.snapshotAt || null);
        }
      } catch {
        // ignore transient schema load error
      } finally {
        setSchemaLoading(false);
      }
    },
    [fbUser, onUnauthorized]
  );

  const autoSelectAxes = useCallback((cols: string[], rows: Array<Record<string, unknown>>) => {
    if (cols.length === 0) {
      setXCol('');
      setYCols([]);
      return;
    }
    const numericCols = cols.filter((c) => rows.some((r) => r[c] !== null && r[c] !== undefined) && rows.every((r) => r[c] === null || r[c] === undefined || isNumericValue(r[c])));
    const nonNumericCols = cols.filter((c) => !numericCols.includes(c));
    const bestX = nonNumericCols[0] || cols[0];
    setXCol(bestX);
    const bestY = numericCols.filter((c) => c !== bestX).slice(0, 2);
    setYCols(bestY.length > 0 ? bestY : numericCols.slice(0, 1));
  }, []);

  const executeSql = useCallback(
    async (queryText: string, options?: { refresh?: boolean; preferredChart?: ChartType }) => {
      const trimmed = queryText.trim();
      if (!trimmed) {
        setError('Digite uma consulta SELECT ou WITH.');
        return;
      }
      setRunning(true);
      setError(null);
      setTooltip(null);
      try {
        const token = await fbUser.getIdToken();
        const res = await fetch('/api/admin/analytics/sql', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ sql: trimmed, refresh: !!options?.refresh })
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized();
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'Erro ao executar SQL.');
          return;
        }
        setResult(json as SqlResult);
        setSnapshotAt(json.snapshotAt || null);
        setSortCol(null);
        autoSelectAxes(json.columns || [], json.rows || []);
        if (options?.preferredChart) setChartType(options.preferredChart);
        if (options?.refresh) loadSchema(false);
      } catch (err) {
        setError((err as Error)?.message || 'Falha de rede ao executar SQL.');
      } finally {
        setRunning(false);
      }
    },
    [fbUser, onUnauthorized, autoSelectAxes, loadSchema]
  );

  useEffect(() => {
    if (initialRanRef.current) return;
    initialRanRef.current = true;
    loadSchema(false);
    executeSql(SQL_PRESETS[0].sql, { preferredChart: SQL_PRESETS[0].chart });
  }, [loadSchema, executeSql]);

  const insertAtCursor = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setSql((prev) => `${prev} ${token}`);
      return;
    }
    const start = el.selectionStart ?? sql.length;
    const end = el.selectionEnd ?? sql.length;
    const next = sql.slice(0, start) + token + sql.slice(end);
    setSql(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const numericColumns = useMemo(() => {
    if (!result || result.rows.length === 0) return [];
    return result.columns.filter(
      (c) =>
        result.rows.some((r) => r[c] !== null && r[c] !== undefined) &&
        result.rows.every((r) => r[c] === null || r[c] === undefined || isNumericValue(r[c]))
    );
  }, [result]);

  const sortedRows = useMemo(() => {
    if (!result) return [];
    if (!sortCol) return result.rows;
    return [...result.rows].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      let cmp = 0;
      if (isNumericValue(av) && isNumericValue(bv)) {
        cmp = toNum(av) - toNum(bv);
      } else {
        cmp = String(av).localeCompare(String(bv), 'pt-BR');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [result, sortCol, sortDir]);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
  };

  const toggleYCol = (col: string) => {
    setYCols((prev) => {
      if (prev.includes(col)) {
        return prev.length > 1 ? prev.filter((c) => c !== col) : prev;
      }
      if (prev.length >= 4) return [...prev.slice(1), col];
      return [...prev, col];
    });
  };

  const exportResult = (format: 'csv' | 'json') => {
    if (!result) return;
    let content = '';
    let mime = 'application/json;charset=utf-8';
    if (format === 'json') {
      content = JSON.stringify(sortedRows, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8';
      const header = result.columns.map(escapeCsvCell).join(',');
      const lines = sortedRows.map((row) => result.columns.map((c) => escapeCsvCell(row[c])).join(','));
      content = [header, ...lines].join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prisoners-dilemma-sql.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportChartPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svg);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = (svg.viewBox.baseVal.width || 760) * scale;
      canvas.height = (svg.viewBox.baseVal.height || 340) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = 'prisoners-dilemma-chart.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const renderChart = () => {
    if (!result || result.rows.length === 0 || chartType === 'table') return null;
    const activeY = yCols.filter((c) => result.columns.includes(c));
    if (!xCol || activeY.length === 0) {
      return (
        <div className="p-6 text-center text-xs font-bold text-[#544E46]">
          Selecione uma coluna X e pelo menos uma coluna numérica (Y) para montar o gráfico.
        </div>
      );
    }

    const chartRows = result.rows.slice(0, 60);
    const W = 780;
    const H = chartType === 'hbar' ? Math.max(260, Math.min(540, chartRows.length * 32 + 70)) : 340;

    if (chartType === 'donut') {
      const yKey = activeY[0];
      const slices = chartRows
        .map((r, i) => ({ label: String(r[xCol] ?? 'null'), value: Math.max(0, toNum(r[yKey])), color: CHART_COLORS[i % CHART_COLORS.length] }))
        .filter((s) => s.value > 0)
        .slice(0, 12);
      const total = slices.reduce((acc, s) => acc + s.value, 0) || 1;
      const cx = 230;
      const cy = H / 2;
      const outerR = 116;
      const innerR = 64;
      let startAngle = -Math.PI / 2;

      return (
        <div className="relative flex flex-col items-center">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[380px]">
            {slices.length === 0 ? (
              <text x={W / 2} y={H / 2} textAnchor="middle" fill="#544E46" fontSize="13" fontWeight="700">
                Sem valores positivos para rosca
              </text>
            ) : (
              slices.map((s, idx) => {
                const frac = s.value / total;
                const angle = frac * Math.PI * 2;
                const endAngle = startAngle + Math.min(angle, Math.PI * 2 - 0.001);
                const x1 = cx + outerR * Math.cos(startAngle);
                const y1 = cy + outerR * Math.sin(startAngle);
                const x2 = cx + outerR * Math.cos(endAngle);
                const y2 = cy + outerR * Math.sin(endAngle);
                const ix1 = cx + innerR * Math.cos(endAngle);
                const iy1 = cy + innerR * Math.sin(endAngle);
                const ix2 = cx + innerR * Math.cos(startAngle);
                const iy2 = cy + innerR * Math.sin(startAngle);
                const largeArc = angle > Math.PI ? 1 : 0;
                const d = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
                startAngle += angle;
                return (
                  <path
                    key={`${s.label}-${idx}`}
                    d={d}
                    fill={s.color}
                    stroke="#FFFDF8"
                    strokeWidth={2}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                    onMouseMove={(e) => {
                      const rect = svgRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setTooltip({
                        x: e.clientX - rect.left + 12,
                        y: e.clientY - rect.top - 12,
                        title: s.label,
                        lines: [{ label: yKey, value: `${fmtVal(s.value)} (${(frac * 100).toFixed(1)}%)`, color: s.color }]
                      });
                    }}
                    onMouseLeave={() => setTooltip(null)}
                  />
                );
              })
            )}
            <text x={cx} y={cy - 4} textAnchor="middle" fill="#1B1916" fontSize="20" fontWeight="800">
              {fmtVal(total)}
            </text>
            <text x={cx} y={cy + 16} textAnchor="middle" fill="#544E46" fontSize="11" fontWeight="700">
              {yKey}
            </text>
            {slices.map((s, i) => (
              <g key={`leg-${i}`} transform={`translate(400, ${44 + i * 24})`}>
                <rect width="12" height="12" rx="3" fill={s.color} />
                <text x="18" y="10" fill="#1B1916" fontSize="12" fontWeight="700">
                  {shortLabel(s.label, 22)} — {fmtVal(s.value)} ({((s.value / total) * 100).toFixed(1)}%)
                </text>
              </g>
            ))}
          </svg>
        </div>
      );
    }

    if (chartType === 'hbar') {
      const padL = 148;
      const padR = 54;
      const padT = 28;
      const padB = 34;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const yKey = activeY[0];
      const maxVal = Math.max(1, ...chartRows.map((r) => Math.max(0, toNum(r[yKey]))));
      const rowH = plotH / Math.max(1, chartRows.length);
      const barH = Math.max(10, rowH * 0.62);

      return (
        <div className="relative">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const gx = padL + plotW * t;
              return (
                <g key={t}>
                  <line x1={gx} y1={padT} x2={gx} y2={H - padB} stroke="#EDE6D6" strokeWidth={1} />
                  <text x={gx} y={H - 12} textAnchor="middle" fill="#544E46" fontSize="10.5" fontWeight="700">
                    {fmtVal(Number((maxVal * t).toFixed(1)))}
                  </text>
                </g>
              );
            })}
            {chartRows.map((r, i) => {
              const v = Math.max(0, toNum(r[yKey]));
              const bw = (v / maxVal) * plotW;
              const y = padT + i * rowH + (rowH - barH) / 2;
              return (
                <g
                  key={i}
                  className="cursor-pointer"
                  onMouseMove={(e) => {
                    const rect = svgRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left + 12,
                      y: e.clientY - rect.top - 12,
                      title: String(r[xCol] ?? 'null'),
                      lines: activeY.map((yk, yi) => ({ label: yk, value: fmtVal(r[yk]), color: CHART_COLORS[yi % CHART_COLORS.length] }))
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  <text x={padL - 8} y={y + barH / 2 + 4} textAnchor="end" fill="#1B1916" fontSize="11.5" fontWeight="700">
                    {shortLabel(r[xCol], 18)}
                  </text>
                  <rect x={padL} y={y} width={Math.max(2, bw)} height={barH} rx={5} fill={CHART_COLORS[0]} />
                  <text x={padL + bw + 6} y={y + barH / 2 + 4} fill="#544E46" fontSize="11" fontWeight="700">
                    {fmtVal(v)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      );
    }

    if (chartType === 'scatter') {
      const padL = 62;
      const padR = 28;
      const padT = 26;
      const padB = 48;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const yKey = activeY[0];
      const xs = chartRows.map((r) => toNum(r[xCol]));
      const ys = chartRows.map((r) => toNum(r[yKey]));
      const minX = Math.min(0, ...xs);
      const maxX = Math.max(1, ...xs);
      const minY = Math.min(0, ...ys);
      const maxY = Math.max(1, ...ys);
      const xSpan = maxX - minX || 1;
      const ySpan = maxY - minY || 1;

      return (
        <div className="relative">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const gy = padT + plotH * (1 - t);
              const gx = padL + plotW * t;
              return (
                <g key={t}>
                  <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="#EDE6D6" />
                  <text x={padL - 8} y={gy + 4} textAnchor="end" fill="#544E46" fontSize="10.5" fontWeight="700">
                    {fmtVal(Number((minY + ySpan * t).toFixed(1)))}
                  </text>
                  <line x1={gx} y1={padT} x2={gx} y2={H - padB} stroke="#F5EFE0" />
                  <text x={gx} y={H - padB + 18} textAnchor="middle" fill="#544E46" fontSize="10.5" fontWeight="700">
                    {fmtVal(Number((minX + xSpan * t).toFixed(1)))}
                  </text>
                </g>
              );
            })}
            <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#1B1916" fontSize="11.5" fontWeight="800">
              {xCol}
            </text>
            {chartRows.map((r, i) => {
              const cx = padL + ((toNum(r[xCol]) - minX) / xSpan) * plotW;
              const cy = padT + plotH - ((toNum(r[yKey]) - minY) / ySpan) * plotH;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={6.5}
                  fill={CHART_COLORS[1]}
                  fillOpacity={0.85}
                  stroke="#1B1916"
                  strokeWidth={1.5}
                  className="cursor-pointer"
                  onMouseMove={(e) => {
                    const rect = svgRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left + 12,
                      y: e.clientY - rect.top - 12,
                      title: `${xCol}: ${fmtVal(r[xCol])}`,
                      lines: [{ label: yKey, value: fmtVal(r[yKey]), color: CHART_COLORS[1] }]
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              );
            })}
          </svg>
        </div>
      );
    }

    // Grouped Vertical Bars or Multi-Series Line
    const padL = 62;
    const padR = 24;
    const padT = 26;
    const padB = 54;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const allVals = chartRows.flatMap((r) => activeY.map((yk) => toNum(r[yk])));
    const maxVal = Math.max(1, ...allVals);
    const stepX = plotW / Math.max(1, chartRows.length);

    return (
      <div className="relative">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gy = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="#EDE6D6" strokeWidth={1} />
                <text x={padL - 8} y={gy + 4} textAnchor="end" fill="#544E46" fontSize="10.5" fontWeight="700">
                  {fmtVal(Number((maxVal * t).toFixed(1)))}
                </text>
              </g>
            );
          })}
          <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#1B1916" strokeWidth={1.5} />

          {chartType === 'bar' &&
            chartRows.map((r, i) => {
              const groupW = Math.min(64, stepX * 0.78);
              const barW = groupW / activeY.length;
              const startX = padL + i * stepX + (stepX - groupW) / 2;
              return (
                <g
                  key={i}
                  className="cursor-pointer"
                  onMouseMove={(e) => {
                    const rect = svgRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left + 12,
                      y: e.clientY - rect.top - 12,
                      title: String(r[xCol] ?? 'null'),
                      lines: activeY.map((yk, yi) => ({ label: yk, value: fmtVal(r[yk]), color: CHART_COLORS[yi % CHART_COLORS.length] }))
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  {activeY.map((yk, yi) => {
                    const v = Math.max(0, toNum(r[yk]));
                    const bh = (v / maxVal) * plotH;
                    return (
                      <rect
                        key={yk}
                        x={startX + yi * barW + 1}
                        y={padT + plotH - bh}
                        width={Math.max(2, barW - 2)}
                        height={Math.max(0, bh)}
                        rx={3}
                        fill={CHART_COLORS[yi % CHART_COLORS.length]}
                      />
                    );
                  })}
                  <text
                    x={padL + i * stepX + stepX / 2}
                    y={H - padB + 18}
                    textAnchor="middle"
                    fill="#1B1916"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {shortLabel(r[xCol], chartRows.length > 10 ? 7 : 12)}
                  </text>
                </g>
              );
            })}

          {chartType === 'line' && (
            <>
              {activeY.map((yk, yi) => {
                const color = CHART_COLORS[yi % CHART_COLORS.length];
                const pts = chartRows.map((r, i) => ({
                  x: padL + (chartRows.length === 1 ? plotW / 2 : (i / (chartRows.length - 1)) * plotW),
                  y: padT + plotH - (Math.max(0, toNum(r[yk])) / maxVal) * plotH,
                  raw: r
                }));
                const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                const area = `${d} L ${pts[pts.length - 1].x} ${H - padB} L ${pts[0].x} ${H - padB} Z`;
                return (
                  <g key={yk}>
                    {yi === 0 && <path d={area} fill={color} fillOpacity={0.12} />}
                    <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                    {pts.map((p, i) => (
                      <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={4.5}
                        fill={color}
                        stroke="#FFFDF8"
                        strokeWidth={1.5}
                        className="cursor-pointer"
                        onMouseMove={(e) => {
                          const rect = svgRef.current?.getBoundingClientRect();
                          if (!rect) return;
                          setTooltip({
                            x: e.clientX - rect.left + 12,
                            y: e.clientY - rect.top - 12,
                            title: `${xCol}: ${p.raw[xCol] ?? 'null'}`,
                            lines: activeY.map((k2, j) => ({ label: k2, value: fmtVal(p.raw[k2]), color: CHART_COLORS[j % CHART_COLORS.length] }))
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                      />
                    ))}
                  </g>
                );
              })}
              {chartRows.map((r, i) => {
                const stride = Math.max(1, Math.ceil(chartRows.length / 12));
                if (i % stride !== 0 && i !== chartRows.length - 1) return null;
                const lx = padL + (chartRows.length === 1 ? plotW / 2 : (i / (chartRows.length - 1)) * plotW);
                return (
                  <text key={`lbl-${i}`} x={lx} y={H - padB + 18} textAnchor="middle" fill="#1B1916" fontSize="10.5" fontWeight="700">
                    {shortLabel(r[xCol], 10)}
                  </text>
                );
              })}
            </>
          )}
        </svg>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Presets Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#544E46] mr-1">
          <Sparkles className="w-3.5 h-3.5 text-[#D99B00]" />
          Presets:
        </span>
        {SQL_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setSql(p.sql);
              executeSql(p.sql, { preferredChart: p.chart });
            }}
            className="pill-btn px-2.5 py-1 text-[11.5px] font-bold hover:bg-[#FDF5CC] hover:border-[#1B1916]"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Main Grid: Schema Explorer + SQL Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
        {/* Schema Explorer */}
        <aside className="surface-card p-3.5 bg-[#FAF6EC] flex flex-col gap-2 max-h-[380px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-[#DDD4C2] pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B1916]">
              <Database className="w-3.5 h-3.5 text-[#2553C7]" />
              Schema SQLite
            </span>
            <button
              type="button"
              onClick={() => loadSchema(true)}
              className="text-[10.5px] font-bold text-[#2553C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
              title="Recarregar snapshot do Firestore"
            >
              <RefreshCw className={`w-3 h-3 ${schemaLoading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
          {schema.length === 0 ? (
            <div className="text-[11px] font-medium text-[#544E46] py-2">Carregando tabelas...</div>
          ) : (
            schema.map((tbl) => {
              const open = !!expandedTables[tbl.name];
              return (
                <div key={tbl.name} className="border-b border-[#EDE6D6] last:border-b-0 pb-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandedTables((prev) => ({ ...prev, [tbl.name]: !prev[tbl.name] }))}
                    className="w-full flex items-center justify-between text-left py-1 text-xs font-mono-num font-bold text-[#1B1916] hover:text-[#2553C7] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1">
                      {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      {tbl.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EDE6D6] text-[#544E46]">
                      {tbl.rowCount}
                    </span>
                  </button>
                  {open && (
                    <div className="flex flex-wrap gap-1 pt-1 pl-4">
                      {tbl.columns.map((col) => (
                        <button
                          key={col.name}
                          type="button"
                          onClick={() => insertAtCursor(col.name)}
                          title={`${col.name} (${col.type}) — clique para inserir`}
                          className="text-[10.5px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-white border border-[#DDD4C2] hover:border-[#1B1916] hover:bg-[#FDF5CC] text-[#1B1916] cursor-pointer"
                        >
                          {col.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </aside>

        {/* SQL Editor */}
        <div className="flex flex-col gap-2.5">
          <div className="rounded-2xl overflow-hidden border-2 border-[#1B1916] bg-[#1B1916] shadow-[0_4px_0_rgba(27,25,22,0.16)]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#2B2723] border-b border-[#3D3731] text-[11px] font-mono-num text-[#DDD4C2]">
              <span>SQLite Read-Only (SELECT / WITH) · Ctrl+Enter para executar</span>
              {snapshotAt && (
                <span className="text-[#F9D63B]">
                  Snapshot: {snapshotAt.slice(11, 19)} UTC
                </span>
              )}
            </div>
            <textarea
              ref={textareaRef}
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  executeSql(sql);
                }
              }}
              spellCheck={false}
              rows={9}
              aria-label="Editor SQL read-only"
              className="w-full p-4 bg-[#1B1916] text-[#F6F2E7] font-mono-num text-xs sm:text-[13px] leading-relaxed focus:outline-none resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={running}
                onClick={() => executeSql(sql)}
                className="play-btn bg-[#1D773F] text-white px-4 h-9 inline-flex items-center gap-1.5 text-xs font-extrabold disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>{running ? 'Executando...' : 'Executar SQL'}</span>
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => executeSql(sql, { refresh: true })}
                className="pill-btn px-3 h-9 inline-flex items-center gap-1.5 text-xs font-bold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
                <span>Recarregar DB</span>
              </button>
            </div>

            {result && (
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-[#544E46]">
                <span>
                  <strong className="text-[#1B1916]">{result.rowCount}</strong> linhas
                  {result.truncated ? ' (limite 1000)' : ''} ·{' '}
                  <strong className="text-[#1B1916]">{result.executionMs}ms</strong>
                </span>
                <button type="button" onClick={() => exportResult('csv')} className="pill-btn px-2.5 h-8 inline-flex items-center gap-1 text-xs font-bold">
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button type="button" onClick={() => exportResult('json')} className="pill-btn px-2.5 h-8 inline-flex items-center gap-1 text-xs font-bold">
                  <Download className="w-3.5 h-3.5" /> JSON
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border-2 border-[#C92532] bg-[#FCE8EA] px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-[#A51D28]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-mono-num break-all">{error}</span>
            </div>
          )}
        </div>
      </div>

      {/* Visualization Controls + Dynamic Chart */}
      {result && (
        <div className="surface-card p-4 sm:p-5 bg-[#FFFDF8] flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE6D6] pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'bar', label: 'Barras', Icon: BarChart3 },
                { id: 'hbar', label: 'Barras Horiz.', Icon: AlignLeft },
                { id: 'line', label: 'Linha', Icon: TrendingUp },
                { id: 'scatter', label: 'Dispersão', Icon: ScatterChart },
                { id: 'donut', label: 'Rosca', Icon: PieChart },
                { id: 'table', label: 'Tabela', Icon: Table2 }
              ] as const).map(({ id, label, Icon }) => {
                const active = chartType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setChartType(id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1B1916] text-[#F9D63B] border-[#1B1916]'
                        : 'bg-white text-[#1B1916] border-[#DDD4C2] hover:bg-[#FAF6EC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {chartType !== 'table' && result.rows.length > 0 && (
              <button
                type="button"
                onClick={exportChartPng}
                className="pill-btn px-3 h-8 inline-flex items-center gap-1.5 text-xs font-bold"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Baixar Gráfico (PNG)</span>
              </button>
            )}
          </div>

          {chartType !== 'table' && result.rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 font-bold text-[#544E46]">
                Eixo X:
                <select
                  value={xCol}
                  onChange={(e) => setXCol(e.target.value)}
                  className="bg-white border-2 border-[#DDD4C2] rounded-lg px-2 py-1 text-[#1B1916] font-mono-num font-bold"
                >
                  {result.columns.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              {numericColumns.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#544E46]">Séries Y:</span>
                  {numericColumns.map((col, idx) => {
                    const selected = yCols.includes(col);
                    const colorIdx = yCols.indexOf(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => toggleYCol(col)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono-num font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                          selected
                            ? 'bg-[#FDF5CC] border-[#1B1916] text-[#1B1916]'
                            : 'bg-white border-[#DDD4C2] text-[#544E46]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: selected ? CHART_COLORS[colorIdx % CHART_COLORS.length] : '#DDD4C2' }}
                          data-idx={idx}
                        />
                        {col}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {chartType !== 'table' && (
            <div className="relative rounded-xl border border-[#EDE6D6] bg-white p-2">
              {result.rows.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-[#544E46]">
                  Consulta executada com sucesso, mas retornou 0 linhas.
                </div>
              ) : (
                renderChart()
              )}

              {tooltip && (
                <div
                  className="pointer-events-none absolute z-20 rounded-xl bg-[#1B1916] text-[#F6F2E7] px-3 py-2 text-xs font-mono-num shadow-lg border border-[#3D3731]"
                  style={{
                    left: Math.min(tooltip.x, 520),
                    top: Math.max(8, tooltip.y)
                  }}
                >
                  <div className="font-bold text-[#F9D63B] mb-1">{tooltip.title}</div>
                  {tooltip.lines.map((l) => (
                    <div key={l.label} className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: l.color }} />
                        {l.label}
                      </span>
                      <span className="font-bold">{l.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sortable Results Table */}
          <div className="overflow-x-auto border border-[#DDD4C2] rounded-xl max-h-[420px]">
            <table className="w-full text-left text-xs font-mono-num border-collapse">
              <thead className="bg-[#EDE6D6] text-[#1B1916] sticky top-0 z-10">
                <tr>
                  {result.columns.map((c) => (
                    <th key={c} className="px-3 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort(c)}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#2553C7] cursor-pointer"
                      >
                        <span>{c}</span>
                        <ArrowUpDown className={`w-3 h-3 ${sortCol === c ? 'text-[#1B1916]' : 'text-[#544E46]/60'}`} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE6D6] bg-white">
                {sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, result.columns.length)} className="px-3 py-6 text-center text-[#544E46]">
                      0 linhas retornadas.
                    </td>
                  </tr>
                ) : (
                  sortedRows.slice(0, 250).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#FAF6EC]">
                      {result.columns.map((c) => (
                        <td key={c} className="px-3 py-2 whitespace-nowrap text-[#1B1916]">
                          {fmtVal(row[c])}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {sortedRows.length > 250 && (
            <div className="text-[11px] font-medium text-[#544E46] text-right">
              Mostrando primeiras 250 de {sortedRows.length} linhas (exporte CSV/JSON para ver todas).
            </div>
          )}
        </div>
      )}
    </div>
  );
};
