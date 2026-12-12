/**
 * Shows a fired alert: a browser notification when the visitor allowed them, and always a toast
 * in the page. The Notification API only works while the tab is open; the extension covers the rest.
 */
import type { AlertRule } from './rules.ts';
import { tokenHref } from '../ui/tokenUrl.ts';

export type Permission = NotificationPermission | 'unsupported';

export function notificationPermission(): Permission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export async function askForNotifications(): Promise<Permission> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

export function tokenLink(mint: string): string {
  return tokenHref(mint);
}

/** Sends the browser notification, if allowed. Clicking it opens the token. */
export function notify(rule: AlertRule, title: string, body: string): boolean {
  if (notificationPermission() !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag: rule.id, icon: '/favicon.svg' });
    n.onclick = () => {
      window.focus();
      window.location.assign(tokenLink(rule.mint));
      n.close();
    };
    return true;
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
    return false;
  }
}

/** In-page toasts: a tiny store the toast stack reads. */
export interface Toast {
  id: string;
  title: string;
  body: string;
  href: string;
}

let toasts: readonly Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const toastStore = {
  list: () => toasts,
  push(t: Toast) {
    toasts = [...toasts.filter((x) => x.id !== t.id), t].slice(-4);
    emit();
  },
  dismiss(id: string) {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
