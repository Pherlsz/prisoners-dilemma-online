import React from 'react';

export type MascotMood = 'neutral' | 'happy' | 'shocked' | 'smug';
export type ReactionState = 'idle' | 'locked' | 'CC' | 'BC' | 'CB' | 'BB' | 'win' | 'tie' | 'loss';

export const MASCOT_MOODS: MascotMood[] = ['neutral', 'happy', 'shocked', 'smug'];

/**
 * Maps all 9 gameplay/result states to the exact Flow sprite moods.
 * Neutral stays shown before simultaneous reveal so opponent strategy is never leaked.
 */
export function getReactionMoods(state: ReactionState): { player: MascotMood; stranger: MascotMood } {
  switch (state) {
    case 'idle':
    case 'locked':
      return { player: 'neutral', stranger: 'neutral' };
    case 'CC':
    case 'tie':
      return { player: 'happy', stranger: 'happy' };
    case 'BC':
    case 'win':
      return { player: 'smug', stranger: 'shocked' };
    case 'CB':
    case 'loss':
      return { player: 'shocked', stranger: 'smug' };
    case 'BB':
      return { player: 'shocked', stranger: 'shocked' };
  }
}

let preloaded = false;
export function preloadMascots() {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  const run = () => {
    const isSmall = window.innerWidth <= 640;
    for (const who of ['player', 'stranger'] as const) {
      for (const mood of MASCOT_MOODS) {
        if (mood === 'neutral') continue;
        const img = new Image();
        img.decoding = 'async';
        img.src = `/assets/mascots/${who}-${mood}${isSmall ? '-sm' : ''}.webp`;
      }
    }
  };
  const win = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 2500 });
  } else {
    window.setTimeout(run, 1200);
  }
}

export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 block ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#F9D63B" stroke="#1B1916" strokeWidth="2.4" />
    <circle cx="12" cy="12" r="6.2" fill="#FCE678" stroke="#B78B00" strokeWidth="1.4" />
  </svg>
);

export const PlayerAvatar: React.FC<{
  mood?: MascotMood;
  className?: string;
  alt?: string;
  priority?: boolean;
}> = ({ mood = 'neutral', className = 'w-full h-full', alt = '', priority = false }) => (
  <picture className="block w-full h-full">
    <source
      type="image/webp"
      srcSet={`/assets/mascots/player-${mood}-sm.webp 200w, /assets/mascots/player-${mood}.webp 400w`}
      sizes="(max-width: 640px) 150px, 220px"
    />
    <img
      src={`/assets/mascots/player-${mood}.png`}
      alt={alt}
      width={400}
      height={440}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      draggable={false}
      className={`object-contain object-bottom select-none pointer-events-none ${className}`}
    />
  </picture>
);

export const OpponentAvatar: React.FC<{
  mood?: MascotMood;
  className?: string;
  alt?: string;
  priority?: boolean;
}> = ({ mood = 'neutral', className = 'w-full h-full', alt = '', priority = false }) => (
  <picture className="block w-full h-full">
    <source
      type="image/webp"
      srcSet={`/assets/mascots/stranger-${mood}-sm.webp 200w, /assets/mascots/stranger-${mood}.webp 400w`}
      sizes="(max-width: 640px) 150px, 220px"
    />
    <img
      src={`/assets/mascots/stranger-${mood}.png`}
      alt={alt}
      width={400}
      height={440}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      draggable={false}
      className={`object-contain object-bottom select-none pointer-events-none ${className}`}
    />
  </picture>
);
