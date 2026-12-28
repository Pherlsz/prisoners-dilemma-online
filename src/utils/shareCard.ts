import { getBrand, formatStr, type Locale, type Translations } from '../i18n';
import { getReactionMoods, type MascotMood } from '../components/Avatars';
import type { MatchEndData, Move } from '../types';

export type ShareCardFormat = 'square' | 'vertical';

export interface ShareCardSpec {
  brandFull: string;
  domain: string;
  outcome: 'win' | 'tie' | 'loss';
  outcomeLabel: string;
  playerMood: MascotMood;
  strangerMood: MascotMood;
  playerLabel: string;
  strangerLabel: string;
  playerScore: number;
  opponentScore: number;
  roundsCount: number;
  avgLabel: string;
  playerAvgText: string;
  roundsLabel: string;
  movesLabel: string;
  coopShort: string;
  betrayShort: string;
  history: Array<{ you: Move; them: Move }>;
  challengeHook: string;
  botBadge: string | null;
  guessBadge: string | null;
  shareText: string;
  shareUrl: string;
}

const SHARE_DOMAIN = 'prisonersdilemma.cloud.run';
const SHARE_URL = `https://${SHARE_DOMAIN}`;

/**
 * Pure builder for the viral share card — strictly NO third-party @handle,
 * strictly NO spoiler by default, and real ended match data only.
 */
export function buildShareCardSpec(
  data: MatchEndData,
  locale: Locale,
  t: Translations,
  includeBotIdentity = false
): ShareCardSpec {
  const brand = getBrand(locale);

  let outcome: 'win' | 'tie' | 'loss' = 'tie';
  if (data.endReason === 'wo_disconnect_win' || data.playerScore > data.opponentScore) {
    outcome = 'win';
  } else if (data.endReason === 'wo_inactivity' || data.playerScore < data.opponentScore) {
    outcome = 'loss';
  }

  const moods = getReactionMoods(outcome);
  const outcomeLabel =
    outcome === 'win'
      ? t.shareOutcomeWin
      : outcome === 'loss'
        ? t.shareOutcomeLoss
        : t.shareOutcomeTie;

  const avgText = data.playerAvg.toFixed(2);
  const history = Array.isArray(data.history)
    ? data.history.map((h) => ({ you: h.you, them: h.them }))
    : [];

  let botBadge: string | null = null;
  if (
    includeBotIdentity &&
    data.reveal?.opponentId &&
    (data.reveal.kind === 'bot' || data.reveal.kind === 'internal_bot')
  ) {
    botBadge = t.opponents[data.reveal.opponentId]?.name || data.reveal.opponentId;
  }

  const guessBadge =
    data.reveal && data.reveal.verifiable !== false && typeof data.reveal.correct === 'boolean'
      ? data.reveal.correct
        ? t.shareGuessedRight
        : t.shareGuessedWrong
      : null;

  const shareText = formatStr(t.shareTextTemplate, {
    r: data.roundsCount,
    brand: brand.full,
    you: data.playerScore,
    them: data.opponentScore,
    avg: avgText
  });

  return {
    brandFull: brand.full,
    domain: SHARE_DOMAIN,
    outcome,
    outcomeLabel,
    playerMood: moods.player,
    strangerMood: moods.stranger,
    playerLabel: t.you,
    strangerLabel: t.stranger,
    playerScore: data.playerScore,
    opponentScore: data.opponentScore,
    roundsCount: data.roundsCount,
    avgLabel: t.shareAvgLabel,
    playerAvgText: avgText,
    roundsLabel: t.shareRoundsLabel,
    movesLabel: t.shareMovesLabel,
    coopShort: t.historyCoopShort,
    betrayShort: t.historyBetrayShort,
    history,
    challengeHook: t.shareChallengeHook,
    botBadge,
    guessBadge,
    shareText,
    shareUrl: SHARE_URL
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawMoveRow(
  ctx: CanvasRenderingContext2D,
  moves: Move[],
  rowLabel: string,
  rowX: number,
  rowY: number,
  rowW: number,
  cellSize: number,
  gap: number,
  labelW: number,
  coopShort: string,
  betrayShort: string,
  monoFont: string,
  bodyFont: string
) {
  const availW = rowW - labelW;
  const maxShown = Math.min(moves.length, 20);
  const shown = moves.slice(-maxShown);
  const n = shown.length;
  if (n === 0) return;

  // Shrink cell width smoothly if many rounds so pills NEVER overflow or collide
  const fittedCell = Math.min(cellSize, Math.max(24, Math.floor((availW - (n - 1) * gap) / n)));
  const totalPillsW = n * fittedCell + (n - 1) * gap;
  const startX = rowX + labelW + (availW - totalPillsW) / 2;

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#544E46';
  ctx.font = `800 ${Math.round(Math.min(18, cellSize * 0.44))}px ${bodyFont}`;
  ctx.fillText(rowLabel, rowX + labelW - 14, rowY + cellSize / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(fittedCell * 0.52)}px ${monoFont}`;

  let cx = startX;
  for (const m of shown) {
    ctx.fillStyle = m === 'C' ? '#1D773F' : '#C92532';
    roundRect(ctx, cx, rowY + (cellSize - fittedCell) / 2, fittedCell, fittedCell, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1B1916';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(m === 'C' ? coopShort : betrayShort, cx + fittedCell / 2, rowY + cellSize / 2 + 1);
    cx += fittedCell + gap;
  }
}

export async function renderShareCardBlob(
  spec: ShareCardSpec,
  format: ShareCardFormat
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  const width = 1080;
  const height = format === 'square' ? 1080 : 1920;
  const isTall = format === 'vertical';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const [playerImg, strangerImg] = await Promise.all([
    loadImage(`/assets/mascots/player-${spec.playerMood}.png`),
    loadImage(`/assets/mascots/stranger-${spec.strangerMood}.png`)
  ]);

  const ink = '#1B1916';
  const paper = '#F6F2E7';
  const panel = '#FFFDF8';
  const subtle = '#EDE6D6';
  const coin = '#F9D63B';
  const muted = '#544E46';
  const displayFont = '"Fredoka", "Plus Jakarta Sans", system-ui, sans-serif';
  const bodyFont = '"Plus Jakarta Sans", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, monospace';

  // Background paper-cream with subtle polka texture
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(27,25,22,0.04)';
  for (let gx = 28; gx < width; gx += 44) {
    for (let gy = 28; gy < height; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const pad = isTall ? 52 : 36;
  const frameX = pad;
  const frameY = pad;
  const frameW = width - pad * 2;
  const frameH = height - pad * 2;
  const innerX = frameX + (isTall ? 44 : 40);
  const innerW = frameW - (isTall ? 88 : 80);

  // Hard editorial card drop shadow + body
  ctx.fillStyle = 'rgba(27,25,22,0.16)';
  roundRect(ctx, frameX + 8, frameY + 10, frameW, frameH, 38);
  ctx.fill();

  ctx.save();
  roundRect(ctx, frameX, frameY, frameW, frameH, 38);
  ctx.fillStyle = panel;
  ctx.fill();
  ctx.clip();

  // Top editorial header strip (brand left + outcome badge right)
  const headerH = isTall ? 156 : 112;
  ctx.fillStyle = subtle;
  ctx.fillRect(frameX, frameY, frameW, headerH);
  ctx.fillStyle = ink;
  ctx.fillRect(frameX, frameY + headerH - 4, frameW, 4);

  // Outcome badge pill on right (compute first so long brand titles never overlap it)
  const bannerColor =
    spec.outcome === 'win' ? '#1D773F' : spec.outcome === 'loss' ? '#C92532' : coin;
  const bannerText = spec.outcome === 'tie' ? ink : '#FFFFFF';
  ctx.font = `700 ${isTall ? 38 : 30}px ${displayFont}`;
  const outcomeW = Math.max(isTall ? 260 : 210, ctx.measureText(spec.outcomeLabel).width + 64);
  const outcomeH = isTall ? 74 : 58;
  const outcomeX = frameX + frameW - (isTall ? 44 : 40) - outcomeW;
  const outcomeY = frameY + (headerH - outcomeH) / 2 - 2;

  ctx.fillStyle = ink;
  roundRect(ctx, outcomeX + 4, outcomeY + 5, outcomeW, outcomeH, 999);
  ctx.fill();
  ctx.fillStyle = bannerColor;
  roundRect(ctx, outcomeX, outcomeY, outcomeW, outcomeH, 999);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.stroke();

  ctx.fillStyle = bannerText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.outcomeLabel, outcomeX + outcomeW / 2, outcomeY + outcomeH / 2 + 1);

  // Brand title on left (auto-scaled to fit available space cleanly)
  const maxBrandW = Math.max(180, outcomeX - innerX - 24);
  let brandFontSize = isTall ? 46 : 36;
  ctx.font = `700 ${brandFontSize}px ${displayFont}`;
  while (brandFontSize > 26 && ctx.measureText(spec.brandFull).width > maxBrandW) {
    brandFontSize -= 2;
    ctx.font = `700 ${brandFontSize}px ${displayFont}`;
  }
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.brandFull, innerX, frameY + headerH / 2 + 1, maxBrandW);

  ctx.restore();

  // Outer ink border drawn crisply on top of clipped header
  roundRect(ctx, frameX, frameY, frameW, frameH, 38);
  ctx.lineWidth = 6;
  ctx.strokeStyle = ink;
  ctx.stroke();

  let cursorY = frameY + headerH + (isTall ? 46 : 24);

  // Optional guess or bot pill (never spoilers by default)
  const pills: string[] = [];
  if (spec.guessBadge) pills.push(spec.guessBadge);
  if (spec.botBadge) pills.push(`Bot: ${spec.botBadge}`);
  if (pills.length > 0) {
    const label = pills.join('  •  ');
    ctx.font = `700 ${isTall ? 28 : 22}px ${bodyFont}`;
    const pillW = Math.min(innerW, ctx.measureText(label).width + 48);
    const pillH = isTall ? 54 : 42;
    ctx.fillStyle = '#FDF5CC';
    roundRect(ctx, width / 2 - pillW / 2, cursorY, pillW, pillH, 999);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, cursorY + pillH / 2 + 1);
    cursorY += pillH + (isTall ? 38 : 18);
  }

  // Neutral Mascot Duel Stage
  const cardGap = isTall ? 46 : 48;
  const cardW = (innerW - cardGap) / 2;
  const hasPills = pills.length > 0;
  const cardH = isTall ? 500 : hasPills ? 290 : 326;

  const drawCharacterCard = (
    cx: number,
    cy: number,
    fill: string,
    label: string,
    img: HTMLImageElement
  ) => {
    ctx.fillStyle = 'rgba(27,25,22,0.12)';
    roundRect(ctx, cx + 6, cy + 7, cardW, cardH, 28);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(ctx, cx, cy, cardW, cardH, 28);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Label top
    ctx.fillStyle = ink;
    ctx.font = `700 ${isTall ? 34 : 26}px ${displayFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + cardW / 2, cy + (isTall ? 48 : 34));

    const availH = cardH - (isTall ? 94 : 66);
    const availW = cardW - 36;
    const scale = Math.min(availW / img.width, availH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx + (cardW - dw) / 2, cy + cardH - 12 - dh, dw, dh);
  };

  drawCharacterCard(innerX, cursorY, '#E5EFF7', spec.playerLabel, playerImg);
  drawCharacterCard(innerX + cardW + cardGap, cursorY, '#EFE7D8', spec.strangerLabel, strangerImg);

  // VS coin badge centered between duel cards
  const vsR = isTall ? 42 : 32;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(width / 2 + 3, cursorY + cardH / 2 + 4, vsR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = coin;
  ctx.beginPath();
  ctx.arc(width / 2, cursorY + cardH / 2, vsR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = `700 ${isTall ? 28 : 22}px ${displayFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VS', width / 2, cursorY + cardH / 2 + 1);

  cursorY += cardH + (isTall ? 56 : 28);

  // Unified Editorial Score & Stats Strip (compact & bold — zero overflow!)
  const stripH = isTall ? 176 : 128;
  ctx.fillStyle = paper;
  roundRect(ctx, innerX, cursorY, innerW, stripH, 26);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  ctx.stroke();

  const sideColW = isTall ? 225 : 210;
  // Subtle vertical dividers
  ctx.fillStyle = '#DDD4C2';
  ctx.fillRect(innerX + sideColW, cursorY + 24, 3, stripH - 48);
  ctx.fillRect(innerX + innerW - sideColW - 3, cursorY + 24, 3, stripH - 48);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Left: Rounds
  ctx.fillStyle = ink;
  ctx.font = `700 ${isTall ? 56 : 42}px ${monoFont}`;
  ctx.fillText(`${spec.roundsCount}`, innerX + sideColW / 2, cursorY + stripH * 0.42);
  ctx.fillStyle = muted;
  ctx.font = `800 ${isTall ? 20 : 15}px ${bodyFont}`;
  ctx.fillText(spec.roundsLabel, innerX + sideColW / 2, cursorY + stripH * 0.75);

  // Center: Main Score
  ctx.fillStyle = ink;
  ctx.font = `700 ${isTall ? 92 : 72}px ${monoFont}`;
  ctx.fillText(`${spec.playerScore} – ${spec.opponentScore}`, width / 2, cursorY + stripH / 2 + 2);

  // Right: Average
  ctx.fillStyle = ink;
  ctx.font = `700 ${isTall ? 56 : 42}px ${monoFont}`;
  ctx.fillText(spec.playerAvgText, innerX + innerW - sideColW / 2, cursorY + stripH * 0.42);
  ctx.fillStyle = muted;
  ctx.font = `800 ${isTall ? 20 : 15}px ${bodyFont}`;
  ctx.fillText(spec.avgLabel, innerX + innerW - sideColW / 2, cursorY + stripH * 0.75);

  cursorY += stripH + (isTall ? 56 : 26);

  // Footer anchor reserved explicitly from bottom so move sequence can NEVER collide
  const domainY = frameY + frameH - (isTall ? 64 : 40);
  const hookH = isTall ? 96 : 68;
  const hookY = domainY - (isTall ? 88 : 66);
  const footerTopY = hookY - hookH / 2;

  // Compact Move Sequence Block (strictly bounded above footerTopY)
  if (spec.history.length > 0) {
    const seqBlockH = isTall ? 220 : 152;
    const seqTopY = cursorY + Math.max(0, (footerTopY - cursorY - seqBlockH) / 2);

    ctx.fillStyle = '#FAF6EC';
    roundRect(ctx, innerX, seqTopY, innerW, seqBlockH, 22);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#DDD4C2';
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${isTall ? 22 : 17}px ${bodyFont}`;
    ctx.fillText(spec.movesLabel, width / 2, seqTopY + (isTall ? 36 : 26));

    const cellSize = isTall ? 48 : 38;
    const rowGap = isTall ? 18 : 10;
    const pillGap = isTall ? 8 : 6;
    const labelW = isTall ? 156 : 128;
    const rowStartY = seqTopY + (isTall ? 68 : 48);

    drawMoveRow(
      ctx,
      spec.history.map((h) => h.you),
      spec.playerLabel,
      innerX + 20,
      rowStartY,
      innerW - 40,
      cellSize,
      pillGap,
      labelW,
      spec.coopShort,
      spec.betrayShort,
      monoFont,
      bodyFont
    );
    drawMoveRow(
      ctx,
      spec.history.map((h) => h.them),
      spec.strangerLabel,
      innerX + 20,
      rowStartY + cellSize + rowGap,
      innerW - 40,
      cellSize,
      pillGap,
      labelW,
      spec.coopShort,
      spec.betrayShort,
      monoFont,
      bodyFont
    );
  }

  // Footer CTA pill + domain
  ctx.font = `700 ${isTall ? 52 : 36}px ${displayFont}`;
  const hookW = Math.min(innerW, ctx.measureText(spec.challengeHook).width + 88);
  ctx.fillStyle = ink;
  roundRect(ctx, width / 2 - hookW / 2 + 4, hookY - hookH / 2 + 5, hookW, hookH, 999);
  ctx.fill();
  ctx.fillStyle = coin;
  roundRect(ctx, width / 2 - hookW / 2, hookY - hookH / 2, hookW, hookH, 999);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.challengeHook, width / 2, hookY + 2);

  ctx.fillStyle = muted;
  ctx.font = `700 ${isTall ? 30 : 22}px ${monoFont}`;
  ctx.fillText(spec.domain, width / 2, domainY);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export PNG blob'));
      },
      'image/png',
      1.0
    );
  });
}
