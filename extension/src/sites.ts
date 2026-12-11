/** The sites the chip runs on, and the storage key for switching it off on one. */
export const SITES = [
  { host: 'dexscreener.com', name: 'DEX Screener' },
  { host: 'birdeye.so', name: 'Birdeye' },
  { host: 'solscan.io', name: 'Solscan' },
  { host: 'geckoterminal.com', name: 'GeckoTerminal' },
  { host: 'pump.fun', name: 'pump.fun' },
  { host: 'jup.ag', name: 'Jupiter' },
  { host: 'gmgn.ai', name: 'GMGN' },
] as const;

/** `fathom.site.<host>`: false switches the chip off there. "www." doesn't count. */
export function siteKey(hostname: string): string {
  return `fathom.site.${hostname.replace(/^www\./, '')}`;
}
