/** Where the portfolio lives, and how many tokens it reads in full (`?top=10`). */
export const PORTFOLIO_PATH = '/portfolio';
export const TOP_CHOICES = [5, 10] as const;

export function isPortfolioPath(pathname: string): boolean {
  return /^\/portfolio\/?$/.test(pathname);
}

export function readTop(search: string): number {
  return new URLSearchParams(search).get('top') === '10' ? 10 : 5;
}
