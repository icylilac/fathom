/** Where the browser extension's page and download live on the site. */
export const EXTENSION_PATH = '/extension';
/** Packed by `pnpm build` (scripts/build-extension.mjs --zip). */
export const EXTENSION_ZIP = '/fathom-extension.zip';

export function isExtensionPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === EXTENSION_PATH;
}
