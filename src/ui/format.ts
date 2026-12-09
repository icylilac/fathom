/** Number formats for the token view. Long-tail prices go down to 1e-9, so small ones keep 3 significant digits. */

export function usd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  if (n >= 1) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (n === 0) return '$0';
  return `$${n.toPrecision(3)}`;
}

/** 0–100 in, "12.3%" out; one decimal below 10, none above. */
export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  // Old, huge-supply tokens price a sliver of supply; "0.0%" would read as none at all.
  if (n > 0 && n < 0.05) return '<0.1%';
  return `${n.toFixed(Math.abs(n) < 10 ? 1 : 0)}%`;
}

/** A ratio like −0.43 as "−43%" or 1.2 as "+120%". */
export function signedPct(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return 'n/a';
  const v = Math.round(ratio * 100);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`;
}

export function compact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  return n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
}

export function shortDate(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return 'n/a';
  return `${new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })} UTC`;
}

/**
 * A small ratio with the precision trade costs need: 0.0014 as "+0.14%", −0.081 as "−8.1%",
 * 0.53 as "+53%". Exact zero prints as "0%".
 */
export function finePct(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return 'n/a';
  const v = ratio * 100;
  const a = Math.abs(v);
  const digits = a < 1 ? 2 : a < 10 ? 1 : 0;
  const text = a.toFixed(digits);
  if (Number(text) === 0) return '0%';
  return `${v > 0 ? '+' : '−'}${text}%`;
}

/** Large dollar amounts, shortened: 2269349 as "$2.27M", 3880.7 as "$3.88K", 135.25 as "$135". */
export function usdShort(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  if (Math.abs(n) < 1_000) return `$${Math.round(n).toLocaleString('en-US')}`;
  return `$${n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })}`;
}

/** How long ago, short: "4s ago", "3m ago", "2h ago", "5d ago". A clock running ahead reads as "just now". */
export function ago(ms: number | null | undefined, now = Date.now()): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return 'n/a';
  const s = Math.floor((now - ms) / 1000);
  if (s < 1) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
