/** Draws the share card on a canvas: the night-desk ground, the token, its price and three stats. */
import { CARD_H, CARD_W, fitTitle, type CardModel } from './card.ts';

const C = {
  ground: '#120a16',
  panel: 'rgba(42, 26, 48, 0.9)',
  line: 'rgba(203, 191, 211, 0.18)',
  ink: '#ffffff',
  muted: '#cbbfd3',
  mint: '#5eead4',
  rose: '#ff8fa3',
  lilac: '#a995c4',
};
const SANS = '"Inter Tight", Inter, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Consolas, monospace';

export function drawCard(ctx: CanvasRenderingContext2D, m: CardModel) {
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // The dot grid from the site's background.
  ctx.fillStyle = 'rgba(203, 191, 211, 0.1)';
  for (let x = 11; x < CARD_W; x += 22) for (let y = 11; y < CARD_H; y += 22) ctx.fillRect(x, y, 1.5, 1.5);
  // A rose glow behind the title.
  const glow = ctx.createRadialGradient(220, 120, 0, 220, 120, 520);
  glow.addColorStop(0, 'rgba(255, 143, 163, 0.18)');
  glow.addColorStop(1, 'rgba(255, 143, 163, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.lilac;
  ctx.font = `600 24px ${MONO}`;
  ctx.fillText(m.eyebrow.toUpperCase(), 64, 96);

  ctx.fillStyle = C.ink;
  ctx.font = `700 76px ${SANS}`;
  const title = fitTitle(m.title);
  ctx.fillText(title, 64, 180);
  ctx.fillStyle = C.lilac;
  ctx.font = `600 40px ${SANS}`;
  ctx.fillText(m.symbol, 64, 232);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.ink;
  ctx.font = `600 56px ${MONO}`;
  ctx.fillText(m.price, CARD_W - 64, 180);
  ctx.textAlign = 'left';

  // Three stat panels.
  const w = (CARD_W - 64 * 2 - 24 * 2) / 3;
  m.stats.slice(0, 3).forEach((s, i) => {
    const x = 64 + i * (w + 24);
    const y = 290;
    roundRect(ctx, x, y, w, 170, 16);
    ctx.fillStyle = C.panel;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.font = `500 24px ${SANS}`;
    ctx.fillText(s.label, x + 28, y + 52);
    ctx.fillStyle = s.tone === 'up' ? C.mint : s.tone === 'down' ? C.rose : C.ink;
    ctx.font = `600 54px ${MONO}`;
    ctx.fillText(s.value, x + 28, y + 128);
  });

  ctx.fillStyle = C.muted;
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText(m.line, 64, 524);

  ctx.fillStyle = C.rose;
  ctx.fillRect(64, 566, 14, 14);
  ctx.fillStyle = C.ink;
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText('fathom', 90, 581);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = `400 22px ${MONO}`;
  ctx.fillText(m.url.replace(/^https?:\/\//, '').slice(0, 48), CARD_W - 64, 581);
  ctx.textAlign = 'left';
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Renders the card to a PNG data URL, after the page's fonts have loaded so the canvas uses them. */
export async function renderCard(m: CardModel): Promise<string> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  drawCard(ctx, m);
  return canvas.toDataURL('image/png');
}
