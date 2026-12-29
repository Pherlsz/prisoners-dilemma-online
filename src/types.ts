export type Move = 'C' | 'B';
export type DecisionKind = 'manual' | 'auto_timeout';

export interface PlayerStats {
  uid?: string;
  handle?: string;
  locale?: string;
  rankedCoins: number;
  rankedRounds: number;
  rankedMatches: number;
  rankedAvg: number;
  totalMatches: number;
  totalRounds: number;
  coops: number;
  betrays: number;
  r1Coops: number;
  r1Total: number;
  retaliateCount: number;
  retaliateOpp: number;
  forgiveCount: number;
  forgiveOpp: number;
  lateBetrays: number;
  lateTotal: number;
  turingCorrect: number;
  turingTotal: number;
  coopDecisionMsSum: number;
  coopDecisionCount: number;
  betrayDecisionMsSum: number;
  betrayDecisionCount: number;
}

export interface LeaderboardEntry {
  handle: string;
  avg: number;
  matches: number;
}

export interface MatchRoundRecord {
  round: number;
  you: Move;
  them: Move;
  youPts: number;
  themPts: number;
  youDecisionMs: number;
  youAutoTimeout?: boolean;
  themAutoTimeout?: boolean;
}

export interface LabProgress {
  current: number;
  total: number;
  completed?: boolean;
}

export interface StrategyCandidate {
  id: string;
  name: string;
  logEvidence: number;
  relativeWeight: number;
  marginalLoss: number;
}

export interface LabAssessment {
  status: 'insufficient' | 'ambiguous' | 'unmatched' | 'supported';
  candidate: StrategyCandidate | null;
  alternatives: StrategyCandidate[];
  reasons: string[];
  evidence: {
    matches: number;
    decisions: number;
    cooperations: number;
    contexts: Record<'CC' | 'CB' | 'BC' | 'BB', number>;
    candidates: StrategyCandidate[];
    bestGap: number;
    baselineGap: number;
  };
  opponentsFaced: Array<{
    match: number;
    botId: string;
    rounds: number;
    playerScore: number;
    oppScore: number;
    guessedBotId?: string | null;
    guessCorrect?: boolean | null;
  }>;
}

export interface MatchActiveState {
  matchId: string;
  mode: 'ranked' | 'lab';
  labProgress?: LabProgress | null;
  round: number;
  playerScore: number;
  opponentScore: number;
  opponentAlias: string;
  history: MatchRoundRecord[];
  inactiveStreak: number;
  maxInactive: number;
  roundSeconds: number;
  remainingSeconds?: number;
  locked: boolean;
  selectedMove: Move | null;
  playerStatus: 'turn' | 'coop' | 'betray' | 'auto';
  opponentStatus: 'thinking' | 'ready' | 'coop' | 'betray' | 'disconnected';
  reconnectRemaining: number | null;
  lastFeedback: {
    outcomeKey: 'CC' | 'BC' | 'CB' | 'BB';
    youPts: number;
    themPts: number;
  } | null;
}

export type OpponentKind =
  | 'external_unverified'
  | 'internal_bot'
  | 'ranked_pattern'
  | 'controlled_qa'
  | 'real_human'
  | 'bot';

export interface LabGuessReveal {
  actualBotId: string;
  guessedBotId: string;
  correct: boolean;
}

export interface MatchEndData {
  matchId: string;
  mode?: 'ranked' | 'lab';
  labProgress?: LabProgress | null;
  labAssessment?: LabAssessment | null;
  labGuessOptions?: string[] | null;
  labGuessReveal?: LabGuessReveal | null;
  labBotRevealed?: string | null;
  endReason: 'surprise' | 'wo_inactivity' | 'wo_disconnect_win' | 'cancelled_disconnect';
  roundsCount: number;
  playerScore: number;
  opponentScore: number;
  playerAvg: number;
  opponentAvg: number;
  opponentAlias: string;
  avgDecisionMs: number;
  guestSessionDelta?: { coins: number; rounds: number; matches: number };
  localStats: {
    coops: number;
    betrays: number;
    autoTimeouts?: number;
    r1Coops: number;
    r1Total: number;
    retaliateCount: number;
    retaliateOpp: number;
    forgiveCount: number;
    forgiveOpp: number;
    lateBetrays: number;
    lateTotal: number;
    coopDecisionMsSum: number;
    coopDecisionCount: number;
    betrayDecisionMsSum: number;
    betrayDecisionCount: number;
  };
  reveal?: {
    verifiable?: boolean;
    correct: boolean | null;
    kind: OpponentKind;
    opponentId: string | null;
  };
  history?: Array<{
    round: number;
    you: Move;
    them: Move;
    youPts: number;
    themPts: number;
    youAutoTimeout?: boolean;
    themAutoTimeout?: boolean;
  }>;
}
