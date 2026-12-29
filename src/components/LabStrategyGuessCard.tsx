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
  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [pinnedInfoId, setPinnedInfoId] = useState<string | null>(null);
  const [hoveredInfoId, setHoveredInfoId] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setActiveIdx(-1);
    setPinnedInfoId(null);
    setHoveredInfoId(null);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    setOpen(false);
    setDraftId(null);
    setActiveIdx(-1);
    setPinnedInfoId(null);
    setHoveredInfoId(null);
  }, [progress.current, options.join(',')]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        closeMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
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

  const openMenuAt = (idx?: number) => {
    const selectedIdx = draftId ? options.indexOf(draftId) : -1;
    setActiveIdx(typeof idx === 'number' ? idx : selectedIdx >= 0 ? selectedIdx : 0);
    setOpen(true);
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (loading || options.length === 0) return;

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenuAt(e.key === 'ArrowUp' ? options.length - 1 : undefined);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? options.length - 1 : prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIdx(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (activeIdx >= 0 && options[activeIdx]) {
        setDraftId(options[activeIdx]);
      }
      closeMenu(true);
    } else if (e.key === 'Tab') {
      closeMenu(false);
    }
  };

  return (
    <div
      data-testid="lab-guess-card"
      className={`surface-card p-4 sm:p-5 bg-[#FFFDF8] flex flex-col gap-3 relative ${
        open ? 'z-30' : 'z-10'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
          LAB {progress.current}/{progress.total}
        </span>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDE6D6] text-[#3E3933]">
          {t.labGuessOptional}
        </span>
      </div>

      <label
        htmlFor="lab-guess-select-btn"
        className="text-base sm:text-lg font-extrabold text-[#141210] leading-snug"
      >
        {t.labGuessQuestion}
      </label>

      <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
        <div ref={wrapRef} className="relative flex-1 min-w-0">
          <button
            ref={triggerRef}
            id="lab-guess-select-btn"
            type="button"
            data-testid="lab-guess-select"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls="lab-guess-listbox"
            aria-activedescendant={open && activeIdx >= 0 && options[activeIdx] ? `lab-opt-${options[activeIdx]}` : undefined}
            disabled={loading}
            onKeyDown={handleTriggerKeyDown}
            onClick={() => {
              if (open) closeMenu(false);
              else openMenuAt();
            }}
            className={`w-full px-3.5 py-2.5 rounded-[14px] border-2 bg-white hover:bg-[#FAF7F0] text-sm font-bold flex items-center justify-between gap-2 text-left shadow-[0_3px_0_rgba(27,25,22,0.12)] cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-2 disabled:opacity-60 ${
              open ? 'border-[#2553C7] bg-[#FAF7F0]' : 'border-[#1B1916]'
            }`}
          >
            <span className={draftName ? 'text-[#141210] truncate' : 'text-[#5A534A] font-semibold truncate'}>
              {draftName || t.labGuessPlaceholder}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#141210] shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </button>

          {open && (
            <div
              id="lab-guess-listbox"
              role="listbox"
              aria-label={t.labGuessQuestion}
              className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border-2 border-[#1B1916] bg-white shadow-[0_14px_30px_rgba(27,25,22,0.18),0_3px_0_rgba(27,25,22,0.12)] overflow-visible divide-y divide-[#EDE6D6]"
            >
              {options.map((botId, idx) => {
                const name = t.opponents[botId]?.name || botId;
                const desc = t.opponents[botId]?.desc || '';
                const isSelected = draftId === botId;
                const isActive = activeIdx === idx;
                const showTip = activeInfoId === botId;

                return (
                  <div
                    key={botId}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={`relative first:rounded-t-[14px] last:rounded-b-[14px] transition-colors ${
                      isSelected
                        ? 'bg-[#E5EFF7]'
                        : isActive
                          ? 'bg-[#FAF7F0]'
                          : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <button
                        id={`lab-opt-${botId}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-testid={`lab-guess-opt-${botId}`}
                        onClick={() => {
                          setDraftId(botId);
                          closeMenu(true);
                        }}
                        className={`flex-1 text-left flex items-center gap-2 text-sm font-bold text-[#141210] cursor-pointer py-0.5 min-w-0 rounded ${
                          isActive ? 'ring-2 ring-[#2553C7]/45 ring-offset-1' : ''
                        } focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-1`}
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
                            className={`absolute right-0 bottom-full mb-2.5 z-50 w-[230px] sm:w-[250px] pointer-events-none transition-all duration-150 origin-bottom-right ${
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

        <button
          type="button"
          data-testid="lab-guess-confirm"
          disabled={!draftId || loading}
          onClick={() => {
            if (!draftId || loading) return;
            closeMenu(false);
            onGuess(draftId);
          }}
          className="play-btn bg-[#1B1916] text-white px-4 py-2.5 text-sm font-extrabold shrink-0 disabled:opacity-45"
        >
          {loading ? t.loadingLabel : t.labGuessConfirm}
        </button>
      </div>
    </div>
  );
};
