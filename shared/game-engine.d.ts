export declare const ROUND_SECONDS: number;
export declare const MAX_INACTIVE_ROUNDS: number;
export declare const RECONNECT_GRACE_SECONDS: number;
export declare const MATCHMAKING_TIMEOUT_MS: number;
export declare const RANK_PRIOR_MEAN: number;
export declare const RANK_PRIOR_WEIGHT: number;
export declare const PUBLIC_BOT_IDS: string[];
export declare const LAB_EXTENDED_10: string[];
export declare const MIN_PATTERN_MATCHES: number;
export declare const MIN_PATTERN_ROUNDS: number;
export declare const MIN_PATTERN_RETAL_OPP: number;

export declare function computeBayesianRankScore(
  coins: number,
  rounds: number,
  priorMean?: number,
  priorWeight?: number
): number;

export declare function sanitizeHandle(raw: unknown): string;
export declare function isValidHandleFormat(handle: string): boolean;
export declare function resolveStrategyId(id: string): string;
export declare function pickLabGuessCandidates(
  actualBotId: string,
  history?: Array<{ p1: string; p2: string }>,
  rng?: () => number
): string[];
