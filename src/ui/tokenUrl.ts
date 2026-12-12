/** The link that opens a token's view. Every page builds token links through this one helper. */
export function tokenHref(mint: string, extra: Record<string, string> = {}, hash = ''): string {
  const q = new URLSearchParams({ mint, view: 'waterline', ...extra });
  return `/?${q}${hash ? `#${hash.replace(/^#/, '')}` : ''}`;
}
