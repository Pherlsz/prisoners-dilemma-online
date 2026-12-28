import React from 'react';
import { RefreshCw, Play, Home } from 'lucide-react';
import { CoinIcon } from './Avatars';
import type { Translations } from '../i18n';
import type { MatchEndData } from '../types';

interface GameOverFallbackProps {
  t: Translations;
  data: MatchEndData;
  onRetry: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

/**
 * Statically bundled fallback screen for Match End.
 * Guarantees authoritative score visibility and replay even if the lazy GameOverScreen chunk fails.
 */
export const GameOverFallback: React.FC<GameOverFallbackProps> = ({
  t,
  data,
  onRetry,
  onPlayAgain,
  onBackToLobby
}) => {
  return (
    <div
      data-testid="gameover-fallback"
      className="w-full max-w-[520px] mx-auto px-4 py-10 min-h-[100dvh] flex flex-col justify-center gap-4"
    >
      <div className="ink-card p-6 bg-[#F9D63B] text-[#1B1916] text-center">
        <h1 className="font-display text-3xl font-bold m-0">{t.gameOverTitle}</h1>
        <p className="text-xs font-bold mt-2 mb-0 opacity-90">{t.gameOverFallbackNotice}</p>
      </div>

      <div className="surface-card p-5 bg-[#FFFDF8] grid grid-cols-2 gap-4 text-center">
        <div>
          <div className="text-xs font-bold uppercase text-[#544E46]">{t.you}</div>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            <span className="font-mono-num text-3xl font-bold text-[#1B1916]">{data.playerScore}</span>
            <CoinIcon className="w-5 h-5" />
          </div>
          <div className="font-mono-num text-xs text-[#544E46] mt-0.5">
            {data.playerAvg.toFixed(2)} {t.ptsPerRd}
          </div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase text-[#544E46]">{t.stranger}</div>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            <span className="font-mono-num text-3xl font-bold text-[#1B1916]">{data.opponentScore}</span>
            <CoinIcon className="w-5 h-5" />
          </div>
          <div className="font-mono-num text-xs text-[#544E46] mt-0.5">
            {data.opponentAvg.toFixed(2)} {t.ptsPerRd}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="pill-btn w-full py-3 flex items-center justify-center gap-2 text-sm font-bold"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={2.25} />
          <span>{t.retryBtn}</span>
        </button>
        <button
          type="button"
          data-testid="play-again-btn"
          onClick={onPlayAgain}
          className="play-btn w-full bg-[#1D773F] text-white py-3.5 flex items-center justify-center gap-2 text-base font-extrabold"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{t.playAgain}</span>
        </button>
        <button
          type="button"
          data-testid="back-lobby-btn"
          onClick={onBackToLobby}
          className="pill-btn w-full py-3 flex items-center justify-center gap-2 text-sm font-bold"
        >
          <Home className="w-4 h-4" strokeWidth={2.25} />
          <span>{t.backToLobby}</span>
        </button>
      </div>
    </div>
  );
};
