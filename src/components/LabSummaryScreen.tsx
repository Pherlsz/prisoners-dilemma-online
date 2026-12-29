import React from 'react';
import { FlaskConical, AlertCircle, CheckCircle2, HelpCircle, Check, X } from 'lucide-react';
import { formatStr, type Translations } from '../i18n';
import type { LabAssessment } from '../types';

interface LabSummaryScreenProps {
  t: Translations;
  assessment: LabAssessment;
}

export const LabSummaryScreen: React.FC<LabSummaryScreenProps> = ({ t, assessment }) => {
  const guessedRows = assessment.opponentsFaced.filter((op) => typeof op.guessCorrect === 'boolean');
  const guessedCount = guessedRows.length;
  const correctCount = guessedRows.filter((op) => op.guessCorrect === true).length;

  const statusConfig = {
    supported: {
      label: t.labStatusSupported,
      className: 'bg-[#E6F4EB] text-[#1D773F] border-[#1D773F]/40',
      Icon: CheckCircle2
    },
    ambiguous: {
      label: t.labStatusAmbiguous,
      className: 'bg-[#FDF5CC] text-[#7A5600] border-[#F9D63B]',
      Icon: HelpCircle
    },
    unmatched: {
      label: t.labStatusUnmatched,
      className: 'bg-[#E5EFF7] text-[#2553C7] border-[#2553C7]/30',
      Icon: AlertCircle
    },
    insufficient: {
      label: t.labStatusInsufficient,
      className: 'bg-[#EDE6D6] text-[#544E46] border-[#DDD4C2]',
      Icon: HelpCircle
    }
  }[assessment.status];

  const StatusIcon = statusConfig.Icon;
  const candidateName = assessment.candidate
    ? t.opponents[assessment.candidate.id]?.name || assessment.candidate.name
    : null;
  const candidateDesc = assessment.candidate
    ? t.opponents[assessment.candidate.id]?.desc || ''
    : '';

  return (
    <div
      data-testid="lab-summary"
      className="surface-card p-5 lg:p-6 bg-[#FFFDF8] flex flex-col gap-4 border-2 border-[#1B1916]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-5 h-5 lg:w-6 lg:h-6 text-[#2553C7]" strokeWidth={2.25} />
          <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] m-0">{t.labResultTitle}</h2>
        </div>
        <span className={`font-mono-num text-xs lg:text-sm font-bold px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${statusConfig.className}`}>
          <StatusIcon className="w-4 h-4" />
          <span>{statusConfig.label}</span>
        </span>
      </div>

      {assessment.status === 'supported' && candidateName && (
        <div className="rounded-xl bg-[#FAF6EC] border border-[#DDD4C2] p-4">
          <div className="font-display text-lg lg:text-xl font-bold text-[#1B1916]">{candidateName}</div>
          {candidateDesc && <p className="text-xs lg:text-sm font-medium text-[#544E46] mt-1 mb-0">{candidateDesc}</p>}
        </div>
      )}

      {assessment.alternatives.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {assessment.alternatives.slice(0, 3).map((alt) => (
            <span
              key={alt.id}
              className="font-mono-num text-xs lg:text-sm font-bold px-3 py-1 rounded-full bg-[#EDE6D6] text-[#1B1916]"
            >
              {t.opponents[alt.id]?.name || alt.name} ({Math.round(alt.relativeWeight * 100)}%)
            </span>
          ))}
        </div>
      )}

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-[#544E46] mb-2">
          {t.labContextsHeading}
        </div>
        <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs lg:text-sm">
          {(['CC', 'CB', 'BC', 'BB'] as const).map((ctx) => (
            <div key={ctx} className="rounded-lg bg-[#F6F2E7] border border-[#DDD4C2] py-2">
              <div className="text-[11px] font-bold text-[#544E46]">{ctx}</div>
              <div className="font-extrabold text-[#1B1916] text-sm lg:text-base">{assessment.evidence.contexts[ctx]}</div>
            </div>
          ))}
        </div>
        <div className="text-xs lg:text-sm font-mono-num text-[#544E46] mt-2">
          {assessment.evidence.matches}p · {assessment.evidence.decisions} {t.labProgressLabel.toLowerCase()}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#544E46]">
            {t.labOpponentsHeading}
          </div>
          {guessedCount > 0 && (
            <span
              data-testid="lab-guess-score-pill"
              className="font-mono-num text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#E5EFF7] text-[#1E40AF]"
            >
              {formatStr(t.labGuessScorePill, { correct: correctCount, total: guessedCount })}
            </span>
          )}
        </div>
        <ul className="divide-y divide-[#EDE6D6] m-0 p-0 list-none text-xs lg:text-sm font-mono-num">
          {assessment.opponentsFaced.map((op) => (
            <li key={op.match} className="py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {guessedCount > 0 && (
                  <span
                    className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-black shrink-0 ${
                      op.guessCorrect === true
                        ? 'bg-[#E8F5EC] text-[#115E2E] border border-[#115E2E]/40'
                        : op.guessCorrect === false
                          ? 'bg-[#FDECEF] text-[#9B1823] border border-[#9B1823]/40'
                          : 'bg-[#EDE6D6] text-[#3E3933]'
                    }`}
                    aria-hidden="true"
                  >
                    {op.guessCorrect === true ? (
                      <Check className="w-3 h-3" strokeWidth={3} />
                    ) : op.guessCorrect === false ? (
                      <X className="w-3 h-3" strokeWidth={3} />
                    ) : (
                      '—'
                    )}
                  </span>
                )}
                <span className="font-bold text-[#1B1916] truncate">
                  #{op.match} · {t.opponents[op.botId]?.name || op.botId}
                </span>
              </div>
              <span className="text-[#544E46] shrink-0">
                {op.playerScore}–{op.oppScore} ({op.rounds}r)
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs lg:text-[13px] font-medium text-[#544E46] leading-relaxed m-0 pt-2.5 border-t border-[#EDE6D6]">
        {t.labResultDisclaimer}
      </p>
    </div>
  );
};
