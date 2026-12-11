/**
 * The page chip: a small panel in the corner of a token page that says where holders bought.
 * It lives in a shadow root so the site's styles can't reach it, follows single-page sites as
 * they change URL, and can be switched off per site from the popup.
 */
import { chipView, type ChipState } from './chipView.ts';
import type { ReadRequest, ReadResponse } from './messages.ts';
import { findTarget, type Target } from './target.ts';
import { CHIP_CSS } from './chipStyle.ts';
import { siteKey } from './sites.ts';

let host: HTMLElement | null = null;
let shadow: ShadowRoot | null = null;
let open = false;
let current: string | null = null;
let state: ChipState = { kind: 'loading' };

function mount(): ShadowRoot {
  if (shadow && host?.isConnected) return shadow;
  host = document.createElement('fathom-chip');
  shadow = host.attachShadow({ mode: 'closed' });
  document.documentElement.append(host);
  return shadow;
}

function unmount() {
  host?.remove();
  host = null;
  shadow = null;
  current = null;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function render() {
  const root = mount();
  const v = chipView(state);
  const box = el('section', `chip${open ? ' open' : ''}`);
  box.setAttribute('aria-label', 'Fathom');

  const head = el('button', `head${v.tone ? ` ${v.tone}` : ''}`, v.title);
  head.type = 'button';
  head.setAttribute('aria-expanded', String(open));
  head.addEventListener('click', () => {
    open = !open;
    render();
  });
  const close = el('button', 'close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Hide Fathom on this page');
  close.addEventListener('click', unmount);
  const top = el('div', 'top');
  top.append(head, close);
  box.append(top);

  if (open) {
    const body = el('div', 'body');
    if (v.busy) body.append(el('p', 'muted', 'Reading the last 30 days of trades and the top holders…'));
    for (const line of v.lines) body.append(el('p', 'line', line));
    if (v.href) {
      const a = el('a', 'open', 'Open in Fathom ↗');
      a.href = v.href;
      a.target = '_blank';
      a.rel = 'noopener';
      body.append(a);
    }
    body.append(el('p', 'foot', 'Data by CoinGecko API'));
    box.append(body);
  }

  const style = el('style', '');
  style.textContent = CHIP_CSS;
  root.replaceChildren(style, box);
}

async function check() {
  const target: Target | null = findTarget(location.href, () => [...document.querySelectorAll('a[href]')].map((a) => (a as HTMLAnchorElement).href));
  const key = target ? `${target.kind}:${target.address}` : null;
  if (key === current) return;
  if (!target) return unmount();
  current = key;
  state = { kind: 'loading' };
  render();
  const request: ReadRequest = { type: 'fathom:read', target };
  const response = await chrome.runtime
    .sendMessage<ReadResponse>(request)
    .catch((): ReadResponse => ({ ok: false, error: 'The extension restarted: reload the page', status: null }));
  // The page may have moved on to another token while this one was read.
  if (current !== key) return;
  state = { kind: 'done', response };
  render();
}

async function start() {
  const key = siteKey(location.hostname);
  const off = (await chrome.storage.local.get(key))[key] === false;
  if (off) return;
  void check();
  // Single-page sites change the URL without reloading, and DEX Screener fills its links in late.
  setInterval(() => void check(), 1500);
}

void start();
