import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import { formatStr, type Translations } from '../i18n';
import type { LabGuessReveal } from '../types';

interface LabStrategyGuessCardProps {
  t: Translations;
  progress: { current: number; total: number };
  options: string[];
  reveal: LabGuessReveal | null;
  loading: boolean;
  onGuess: (botId: string) => void;
}

export const LabStrategyGuessCard: React.FC<LabStrategyGuessCardProps> = ({
  t,
  progress,
  options,
  reveal,
  loading,
  onGuess
}) => {
  const [open, setOpen] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [pinnedInfoId, setPinnedInfoId] = useState<string | null>(null);
  const [hoveredInfoId, setHoveredInfoId] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setDraftId(null);
    setPinnedInfoId(null);
    setHoveredInfoId(null);
  }, [progress.current, options.join(',')]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPinnedInfoId(null);
        setHoveredInfoId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinnedInfoId(null);
        setHoveredInfoId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (reveal) {
    const actualName = t.opponents[reveal.actualBotId]?.name || reveal.actualBotId;
    const actualDesc = t.opponents[reveal.actualBotId]?.desc || '';
    const pickedName = t.opponents[reveal.guessedBotId]?.name || reveal.guessedBotId;
    const isCorrect = reveal.correct;

    return (
      <div
        data-testid="lab-guess-reveal"
        className={`rounded-[20px] border-2 p-4 sm:p-5 flex flex-col gap-1.5 ${
          isCorrect
            ? 'bg-[#E8F5EC] border-[#115E2E]/45'
            : 'bg-[#FDECEF] border-[#9B1823]/40'
        }`}
      >
        <div
          className={`flex items-center gap-2 text-base sm:text-lg font-extrabold leading-snug ${
            isCorrect ? 'text-[#115E2E]' : 'text-[#9B1823]'
          }`}
        >
          {isCorrect ? (
            <Check className="w-5 h-5 shrink-0" strokeWidth={3} aria-hidden="true" />
          ) : (
            <X className="w-5 h-5 shrink-0" strokeWidth={3} aria-hidden="true" />
          )}
          <span>
            {formatStr(isCorrect ? t.labGuessCorrectTitle : t.labGuessWrongTitle, {
              name: actualName
            })}
          </span>
        </div>
        {!isCorrect && (
          <div className="text-xs font-semibold text-[#5B2127]">
            {formatStr(t.labGuessYouPicked, { name: pickedName })}
          </div>
        )}
        {actualDesc && (
          <p className="text-sm font-medium text-[#1F1C19] leading-snug m-0">{actualDesc}</p>
        )}
      </div>
    );
  }

  const activeInfoId = hoveredInfoId || pinnedInfoId;
  const draftName = draftId ? t.opponents[draftId]?.name || draftId : null;

  return (
    <div
      data-testid="lab-guess-card"
      className="surface-card p-4 sm:p-5 bg-[#FFFDF8] flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
          LAB {progress.current}/{progress.total}
        </span>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDE6D6] text-[#3E3933]">
          {t.labGuessOptional}
        </span>
      </div>

      <div className="text-base sm:text-lg font-extrabold text-[#141210] leading-snug">
        {t.labGuessQuestion}
      </div>

      <div className="relative" ref={wrapRef}>
        <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
          <button
            type="button"
            data-testid="lab-guess-select"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls="lab-guess-listbox"
            disabled={loading}
            onClick={() => {
              setOpen((prev) => {
                if (prev) {
                  setPinnedInfoId(null);
                  setHoveredInfoId(null);
                }
                return !prev;
              });
            }}
            className="flex-1 px-3.5 py-2.5 rounded-[14px] border-2 border-[#1B1916] bg-white hover:bg-[#FAF7F0] text-sm font-bold flex items-center justify-between gap-2 text-left shadow-[0_3px_0_rgba(27,25,22,0.12)] cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-2 disabled:opacity-60"
          >
            <span className={draftName ? 'text-[#141210] truncate' : 'text-[#5A534A] font-semibold truncate'}>
              {draftName || t.labGuessPlaceholder}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#141210] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            data-testid="lab-guess-confirm"
            disabled={!draftId || loading}
            onClick={() => {
              if (!draftId || loading) return;
              setOpen(false);
              setPinnedInfoId(null);
              setHoveredInfoId(null);
              onGuess(draftId);
            }}
            className="play-btn bg-[#1B1916] text-white px-4 py-2.5 text-sm font-extrabold shrink-0 disabled:opacity-45"
          >
            {loading ? t.loadingLabel : t.labGuessConfirm}
          </button>
        </div>

        {open && (
          <div
            id="lab-guess-listbox"
            role="listbox"
            aria-label={t.labGuessQuestion}
            className="mt-2 rounded-2xl border-2 border-[#1B1916] bg-white shadow-[0_6px_0_rgba(27,25,22,0.14)] overflow-visible divide-y divide-[#EDE6D6] relative z-20"
          >
            {options.map((botId) => {
              const name = t.opponents[botId]?.name || botId;
              const desc = t.opponents[botId]?.desc || '';
              const isSelected = draftId === botId;
              const showTip = activeInfoId === botId;

              return (
                <div
                  key={botId}
                  className={`relative first:rounded-t-[14px] last:rounded-b-[14px] transition-colors ${
                    isSelected ? 'bg-[#E5EFF7]' : 'bg-white hover:bg-[#FAF7F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-testid={`lab-guess-opt-${botId}`}
                      onClick={() => {
                        setDraftId(botId);
                        setOpen(false);
                        setPinnedInfoId(null);
                        setHoveredInfoId(null);
                      }}
                      className="flex-1 text-left flex items-center gap-2 text-sm font-bold text-[#141210] cursor-pointer py-0.5 min-w-0 focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-1 rounded"
                    >
                      <span className="w-4 text-[#1E40AF] font-black text-xs shrink-0">
                        {isSelected ? '✓' : ''}
                      </span>
                      <span className="truncate">{name}</span>
                    </button>

                    {desc && (
                      <div className="relative inline-flex items-center shrink-0">
                        <button
                          type="button"
                          data-testid={`lab-guess-info-${botId}`}
                          aria-label={formatStr(t.labInfoAria, { name })}
                          aria-describedby={`lab-tip-${botId}`}
                          aria-expanded={showTip}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPinnedInfoId((prev) => (prev === botId ? null : botId));
                            setHoveredInfoId(null);
                          }}
                          onMouseEnter={() => {
                            if (pinnedInfoId && pinnedInfoId !== botId) setPinnedInfoId(null);
                            setHoveredInfoId(botId);
                          }}
                          onMouseLeave={() => {
                            setHoveredInfoId((prev) => (prev === botId ? null : prev));
                          }}
                          onFocus={() => {
                            if (pinnedInfoId && pinnedInfoId !== botId) setPinnedInfoId(null);
                            setHoveredInfoId(botId);
                          }}
                          onBlur={() => {
                            setHoveredInfoId((prev) => (prev === botId ? null : prev));
                          }}
                          className={`w-[26px] h-[26px] rounded-full border-[1.5px] text-xs font-extrabold italic inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-2 ${
                            showTip
                              ? 'bg-[#2553C7] border-[#2553C7] text-white'
                              : 'bg-white border-[#B5AA97] text-[#3E3933] hover:bg-[#2553C7] hover:border-[#2553C7] hover:text-white'
                          }`}
                        >
                          i
                        </button>

                        <div
                          id={`lab-tip-${botId}`}
                          role="tooltip"
                          className={`absolute right-0 bottom-full mb-2.5 z-30 w-[230px] sm:w-[250px] pointer-events-none transition-all duration-150 origin-bottom-right ${
                            showTip
                              ? 'opacity-100 scale-100 translate-y-0'
                              : 'opacity-0 scale-95 translate-y-1'
                          }`}
                        >
                          <div className="relative bg-[#1B1916] text-[#FFFDF8] text-xs font-medium leading-snug rounded-xl px-3 py-2.5 shadow-[0_8px_20px_rgba(27,25,22,0.32)] border border-[#3E3933]">
                            <div className="font-bold text-[#F9D63B] mb-0.5">{name}</div>
                            <div>{desc}</div>
                            <span
                              aria-hidden="true"
                              className="absolute right-[8px] -bottom-[6px] w-2.5 h-2.5 rotate-45 bg-[#1B1916] border-r border-b border-[#3E3933]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs font-medium text-[#3E3933] leading-snug m-0">
        {t.labGuessTooltipHint}
      </p>
    </div>
  );
};
