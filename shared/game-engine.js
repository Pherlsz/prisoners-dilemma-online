// Shared Game Theory Engine (Single Mode + Optional Strategy Lab)
import { STRATEGIES, chooseBotMove, LAB_CAMPAIGN, classifyStrategies, scoreStrategies, payoff as kitPayoff } from './dilema-strategies.js';

export const ROUND_SECONDS = 12;
export const MAX_INACTIVE_ROUNDS = 2;
export const RECONNECT_GRACE_SECONDS = 8;
export const MATCHMAKING_TIMEOUT_MS = 5000;

// Bayesian-smoothed ranking score: fair between players with few vs many rounds
export const RANK_PRIOR_MEAN = 2.0;
export const RANK_PRIOR_WEIGHT = 20;

export function computeBayesianRankScore(coins, rounds, priorMean = RANK_PRIOR_MEAN, priorWeight = RANK_PRIOR_WEIGHT) {
  const c = Math.max(0, Number(coins || 0));
  const r = Math.max(0, Number(rounds || 0));
  return Number(((c + priorMean * priorWeight) / (r + priorWeight)).toFixed(4));
}

export const PRISONER_PAYOFFS = {
  CC: [3, 3],
  BC: [5, 0],
  CB: [0, 5],
  BB: [1, 1]
};

export function getPayoff(p1Choice, p2Choice) {
  if ((p1Choice === 'C' || p1Choice === 'B') && (p2Choice === 'C' || p2Choice === 'B')) {
    return [...kitPayoff(p1Choice, p2Choice)];
  }
  return [0, 0];
}

// Hidden exponential end curve (prevents backward induction)
export function getEndProbability(round) {
  if (round < 5) return 0;
  if (round >= 20) return 1;
  return Math.min(1, 0.05 * Math.pow(1.26, round - 5));
}

export function shouldMatchEnd(round, rng = Math.random) {
  const p = getEndProbability(round);
  if (p <= 0) return false;
  if (p >= 1) return true;
  return rng() < p;
}

export function getRoundBucket(round) {
  if (round <= 1) return 'r1';
  if (round === 2) return 'r2';
  if (round === 3) return 'r3';
  if (round === 4) return 'r4';
  if (round === 5) return 'r5';
  if (round <= 8) return 'r6_8';
  if (round <= 12) return 'r9_12';
  return 'r13p';
}

export const BOT_ALIASES = [
  '@misterio_01', '@shadow_gt', '@anon_77', '@player_x',
  '@enigma_99', '@rival_42', '@masked_08', '@echo_17',
  '@cipher_04', '@nova_gt', '@velvet_23', '@kairo_11'
];

export const RESERVED_HANDLES = new Set([
  'admin', 'dilema', 'trustfold', 'guest', 'convidado', 'invitado',
  'stranger', 'estranho', 'extrano', 'support', 'suporte', 'system',
  'moderator', 'mod', 'root', 'bot', 'server'
]);

export function sanitizeHandle(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
}

export function isValidHandleFormat(handle) {
  return /^[a-z0-9_]{3,16}$/.test(handle);
}

// Legacy bot ID alias mapping (preserves compatibility with historical records)
export const LEGACY_BOT_ALIASES = {
  tit_for_tat: 'tft',
  grudger: 'grim',
  always_betray: 'all_b'
};

export function resolveStrategyId(id) {
  return LEGACY_BOT_ALIASES[id] || id;
}

// 12 contrasting strategies from the tested kit for public cold-start fallback
export const PUBLIC_BOT_IDS = [
  'all_c',
  'all_b',
  'tft',
  'suspicious_tft',
  'generous_tft',
  'grim',
  'pavlov',
  'random',
  'two_tats',
  'alternator',
  'prober',
  'hard_prober'
];

// Lab campaign subsets (4 = first 4 of LAB_CAMPAIGN, 6 = LAB_CAMPAIGN, 10 = LAB_EXTENDED_10)
export const LAB_EXTENDED_10 = [
  ...LAB_CAMPAIGN,
  'two_tats',
  'random',
  'grim',
  'alternator'
];

export function createStrategyBot(rawId, rng = Math.random) {
  const id = resolveStrategyId(rawId);
  const strat = STRATEGIES.find((s) => s.id === id);
  if (!strat) {
    throw new Error(`Unknown strategy id: ${rawId}`);
  }
  return {
    id: strat.id,
    name: strat.name,
    family: strat.family,
    isHumanLike: false,
    isRankedPattern: false,
    decide: (h) => {
      const own = h.map((r) => r.opponent);
      const other = h.map((r) => r.player);
      return chooseBotMove(strat.id, { own, other }, rng);
    }
  };
}

export const CLASSIC_BOT_POOL = PUBLIC_BOT_IDS.map((id) => createStrategyBot(id));

export { STRATEGIES, LAB_CAMPAIGN, classifyStrategies, scoreStrategies };

// Qualification thresholds before a real player's style can be sampled as a ranked pattern
export const MIN_PATTERN_MATCHES = 3;
export const MIN_PATTERN_ROUNDS = 25;
export const MIN_PATTERN_RETAL_OPP = 3;

export function isQualifiedRankedPattern(doc) {
  if (!doc) return false;
  const matches = Number(doc.matches ?? doc.rankedMatches ?? 0);
  const totalMoves = Number(doc.totalMoves ?? (Number(doc.coops || 0) + Number(doc.betrays || 0)));
  const retalOpp = Number(doc.retaliateOpp ?? 0);
  return (
    matches >= MIN_PATTERN_MATCHES &&
    totalMoves >= MIN_PATTERN_ROUNDS &&
    retalOpp >= MIN_PATTERN_RETAL_OPP
  );
}

function createRankedPatternOpponent(patternDoc, rng = Math.random) {
  const r1 = typeof patternDoc.r1 === 'number' ? patternDoc.r1 : 70;
  const retal = typeof patternDoc.retal === 'number' ? patternDoc.retal : 65;
  const forgive = typeof patternDoc.forgive === 'number' ? patternDoc.forgive : 35;
  const greed = typeof patternDoc.greed === 'number' ? patternDoc.greed : 30;
  const coopBase = typeof patternDoc.coopPct === 'number' ? patternDoc.coopPct : 65;

  return {
    id: 'ranked_pattern',
    isHumanLike: false,
    isRankedPattern: true,
    sourceUid: patternDoc.uid,
    // Keep anonymous alias from BOT_ALIASES so real players' @handles are never leaked!
    decide: (h) => {
      if (h.length === 0) return rng() * 100 < r1 ? 'C' : 'B';

      const prev = h[h.length - 1];
      const oppMoved = prev.player; // the player facing this pattern
      const selfMoved = prev.opponent; // this pattern's last move

      // Count how many consecutive times the opponent betrayed us
      let betrayStreak = 0;
      for (let i = h.length - 1; i >= 0; i--) {
        if (h[i].player === 'B') betrayStreak++;
        else break;
      }

      if (selfMoved === 'B' && oppMoved === 'B') {
        const forgiveProb = Math.max(8, forgive - Math.max(0, betrayStreak - 1) * 12);
        return rng() * 100 < forgiveProb ? 'C' : 'B';
      }

      if (selfMoved === 'C' && oppMoved === 'B') {
        const retalProb = Math.min(96, retal + Math.max(0, betrayStreak - 1) * 20);
        return rng() * 100 < retalProb ? 'B' : 'C';
      }

      if (selfMoved === 'B' && oppMoved === 'C') {
        return rng() * 100 < greed ? 'B' : 'C';
      }

      if (h.length >= 6 && rng() * 100 < Math.min(45, greed)) {
        return 'B';
      }
      return rng() * 100 < Math.max(r1, coopBase) ? 'C' : 'B';
    }
  };
}

// Weighted live-queue pool: engaging human-like strategies appear more often;
// mechanical/extreme bots remain possible at low weight (Strategy Lab unchanged).
export const PUBLIC_BOT_WEIGHTS = [
  ['tft', 3],
  ['generous_tft', 3],
  ['pavlov', 3],
  ['two_tats', 3],
  ['firm_fair', 3],
  ['joss', 3],
  ['prober', 3],
  ['suspicious_tft', 3],
  ['fool_once', 3],
  ['grim', 2],
  ['hard_prober', 2],
  ['davis', 2],
  ['random', 1],
  ['alternator', 1],
  ['all_c', 1],
  ['all_b', 1]
];

function pickWeightedBotId(excludeSet, rng = Math.random) {
  const filtered = PUBLIC_BOT_WEIGHTS.filter(([id]) => !excludeSet.has(id));
  const pool = filtered.length > 0 ? filtered : PUBLIC_BOT_WEIGHTS;
  const totalWeight = pool.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * totalWeight;
  for (const [id, w] of pool) {
    r -= w;
    if (r <= 0) return id;
  }
  return pool[pool.length - 1][0];
}

/**
 * Picks a silent 5s cold-start opponent:
 * - 55% chance (when qualified real ranked patterns exist and not excluded) to pick a ranked player's action pattern closest to `targetAvg`.
 * - Otherwise picks from the weighted human-like bot pool, avoiding `excludeBotIds`.
 */
export function pickSilentOpponent(rankedPatterns = [], targetAvg = null, rng = Math.random, excludeBotIds = []) {
  const excludeSet = new Set(Array.isArray(excludeBotIds) ? excludeBotIds : []);
  const qualified = rankedPatterns.filter(isQualifiedRankedPattern);
  const canPickPattern = qualified.length > 0 && !(excludeSet.has('ranked_pattern') && PUBLIC_BOT_WEIGHTS.length > 0);
  if (canPickPattern && rng() < 0.55) {
    let pool = qualified;
    if (typeof targetAvg === 'number' && !Number.isNaN(targetAvg)) {
      const sorted = [...qualified].sort(
        (a, b) =>
          Math.abs(Number(a.rankedAvg ?? 2.0) - targetAvg) -
          Math.abs(Number(b.rankedAvg ?? 2.0) - targetAvg)
      );
      pool = sorted.slice(0, Math.min(3, sorted.length));
    }
    const chosen = pool[Math.floor(rng() * pool.length)];
    return createRankedPatternOpponent(chosen, rng);
  }
  const chosenId = pickWeightedBotId(excludeSet, rng);
  return createStrategyBot(chosenId, rng);
}

export function computeMetricsProfile(stats = {}) {
  const coops = Number(stats.coops || 0);
  const betrays = Number(stats.betrays || 0);
  const totalMoves = coops + betrays;

  if (totalMoves === 0) {
    return {
      ready: false,
      totalMoves: 0,
      retaliateOpp: 0,
      archetype: 'new',
      axes: { r1: 65, retal: 65, forgive: 35, greed: 30 },
      coopPct: 60
    };
  }

  const r1Total = Number(stats.r1Total || 0);
  const r1Coops = Number(stats.r1Coops || 0);
  const retalOpp = Number(stats.retaliateOpp || 0);
  const retalCount = Number(stats.retaliateCount || 0);
  const forgiveOpp = Number(stats.forgiveOpp || 0);
  const forgiveCount = Number(stats.forgiveCount || 0);
  const lateTotal = Number(stats.lateTotal || 0);
  const lateBetrays = Number(stats.lateBetrays || 0);

  const smoothPct = (hits, total, priorPct, weight = 3) =>
    Math.round(((hits + (priorPct / 100) * weight) / (total + weight)) * 100);

  const coopPct = smoothPct(coops, totalMoves, 60, 4);
  const r1 = smoothPct(r1Coops, r1Total, 68, 3);
  const retal = smoothPct(retalCount, retalOpp, 68, 3);
  const forgive = smoothPct(forgiveCount, forgiveOpp, 32, 3);
  const greed = smoothPct(lateBetrays, lateTotal, 28, 3);

  let archetype = 'strategist';
  if (coopPct >= 78 && greed <= 35) archetype = 'diplomat';
  else if (coopPct <= 28) archetype = 'predator';
  else if (r1 >= 60 && retal >= 65 && forgive <= 35) archetype = 'grudger';
  else if (r1 >= 55 && retal >= 50) archetype = 'tit_for_tat';
  else if (greed >= 58) archetype = 'opportunist';
  else if (forgive >= 60) archetype = 'peacemaker';

  return {
    ready: true,
    totalMoves,
    retaliateOpp: retalOpp,
    archetype,
    axes: { r1, retal, forgive, greed },
    coopPct
  };
}

function shuffleWithRng(arr, rng = Math.random) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickLabGuessCandidates(actualBotId, history = [], rng = Math.random) {
  const actual = resolveStrategyId(actualBotId);
  const actualDef = STRATEGIES.find((s) => s.id === actual) || null;
  const actualFamily = actualDef?.family || null;

  const validPairs = Array.isArray(history)
    ? history.filter((h) => (h?.p1 === 'C' || h?.p1 === 'B') && (h?.p2 === 'C' || h?.p2 === 'B'))
    : [];
  const playerMoves = validPairs.map((h) => h.p1);
  const botMoves = validPairs.map((h) => h.p2);

  const candidates = STRATEGIES.filter((s) => s.id !== actual).map((s) => {
    let diffScore = 0;
    for (let r = 0; r < botMoves.length; r++) {
      const pC = s.cooperationProbability({
        own: botMoves.slice(0, r),
        other: playerMoves.slice(0, r)
      });
      diffScore += botMoves[r] === 'C' ? 1 - pC : pC;
    }
    return { id: s.id, family: s.family, diffScore };
  });

  const shuffled = shuffleWithRng(candidates, rng);
  const picked = [];
  const pickedIds = new Set();
  const usedFamilies = new Set();
  if (actualFamily) usedFamilies.add(actualFamily);

  const take = (item) => {
    if (picked.length >= 3 || pickedIds.has(item.id)) return;
    picked.push(item.id);
    pickedIds.add(item.id);
    usedFamilies.add(item.family);
  };

  // Pass 1: distinguishable distractors from distinct families (excluding actual's family when possible)
  for (const c of shuffled) {
    if (picked.length >= 3) break;
    if (c.diffScore >= 0.75 && !usedFamilies.has(c.family)) take(c);
  }
  // Pass 2: any remaining distinguishable distractors
  for (const c of shuffled) {
    if (picked.length >= 3) break;
    if (c.diffScore >= 0.75 && !pickedIds.has(c.id)) take(c);
  }
  // Pass 3: fallback for very short/uniform matches, sorted by highest divergence
  if (picked.length < 3) {
    const byDiff = [...shuffled].sort((a, b) => b.diffScore - a.diffScore);
    for (const c of byDiff) {
      if (picked.length >= 3) break;
      if (!pickedIds.has(c.id)) take(c);
    }
  }

  return shuffleWithRng([actual, ...picked], rng);
}
