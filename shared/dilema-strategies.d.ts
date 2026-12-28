/**
 * Dilema strategy lab — pure server-side rules and descriptive evidence.
 * No browser, storage, identity, network, telemetry, or human/bot detection.
 * Inspired by classic policies; QA variants retain the exact prior test rules.
 */
export type Move = 'C' | 'B';
export type History = Readonly<{
    own: readonly Move[];
    other: readonly Move[];
}>;
export type MatchHistory = History & Readonly<{
    observed?: readonly boolean[];
}>;
export type Family = 'baseline' | 'reciprocity' | 'forgiving' | 'punishment' | 'adaptive' | 'exploratory' | 'stochastic';
type Policy = (h: History) => number;
type Strategy = {
    id: string;
    name: string;
    family: Family;
    description: string;
    cooperationProbability: Policy;
};
export declare const STRATEGIES: readonly [Strategy & {
    id: "all_c";
}, Strategy & {
    id: "all_b";
}, Strategy & {
    id: "tft";
}, Strategy & {
    id: "suspicious_tft";
}, Strategy & {
    id: "two_tats";
}, Strategy & {
    id: "grim";
}, Strategy & {
    id: "pavlov";
}, Strategy & {
    id: "random";
}, Strategy & {
    id: "alternator";
}, Strategy & {
    id: "joss";
}, Strategy & {
    id: "generous_tft";
}, Strategy & {
    id: "prober";
}, Strategy & {
    id: "hard_prober";
}, Strategy & {
    id: "davis";
}, Strategy & {
    id: "firm_fair";
}, Strategy & {
    id: "fool_once";
}, Strategy & {
    id: "handshake";
}, Strategy & {
    id: "reverse_grim";
}, Strategy & {
    id: "spiteful_tft";
}, Strategy & {
    id: "negation";
}];
export type StrategyId = typeof STRATEGIES[number]['id'];
export declare function chooseBotMove(id: string, h: History, rng?: () => number): Move;
export declare function payoff(a: Move, b: Move): readonly [number, number];
export interface CandidateEvidence {
    id: string;
    name: string;
    logEvidence: number;
    relativeWeight: number;
    marginalLoss: number;
}
export interface StrategyEvidence {
    matches: number;
    decisions: number;
    cooperations: number;
    contexts: Record<'CC' | 'CB' | 'BC' | 'BB', number>;
    candidates: CandidateEvidence[];
    baselines: {
        id: string;
        logEvidence: number;
    }[];
    baselineEvidence: number;
    bestGap: number;
    baselineGap: number;
}
export declare function scoreStrategies(matches: readonly MatchHistory[]): StrategyEvidence;
export interface ClassificationThresholds {
    minMatches: number;
    minDecisions: number;
    minContexts: number;
    minContextOccurrences: number;
    minLogGap: number;
    minRelativeWeight: number;
    minBaselineGap: number;
    maxMarginalLoss: number;
}
/** Provisional gates calibrated on the synthetic six-bot campaign; re-validate before any human interpretation. */
export declare const DEFAULT_THRESHOLDS: ClassificationThresholds;
export interface StrategyAssessment {
    status: 'insufficient' | 'ambiguous' | 'unmatched' | 'supported';
    candidate: CandidateEvidence | null;
    alternatives: CandidateEvidence[];
    reasons: string[];
    evidence: StrategyEvidence;
}
export declare function assessEvidence(evidence: StrategyEvidence, thresholds?: ClassificationThresholds): StrategyAssessment;
export declare function classifyStrategies(matches: readonly MatchHistory[], thresholds?: ClassificationThresholds): StrategyAssessment;
/** Six contrasting conditions for an optional, unranked lab campaign.
 *  Randomize order; reveal the bot only after finishing the experiment. */
export declare const LAB_CAMPAIGN: readonly ["all_c", "all_b", "tft", "generous_tft", "hard_prober", "pavlov"];
export {};
