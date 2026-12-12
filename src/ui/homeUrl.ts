/** The home page's paths. Anything the app doesn't know gets the "not found" page instead of a silent home page. */
export function isHomePath(pathname: string): boolean {
  return pathname === '/' || pathname === '' || pathname === '/index.html';
}
