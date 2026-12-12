/** Sets the tab's title while a page is showing, as "<title> · Fathom", and puts the old one back after. */
import { useEffect } from 'react';

export function pageTitle(title: string): string {
  return title ? `${title} · Fathom` : 'Fathom · know where you stand';
}

export function usePageTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = pageTitle(title);
    return () => {
      document.title = before;
    };
  }, [title]);
}
