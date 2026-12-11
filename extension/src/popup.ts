/** The toolbar popup: this tab's token, a box to read any mint, and the per-site chip switch. */
import { MINT_RE } from '../../src/cg/coverage.ts';
import { chipView } from './chipView.ts';
import type { ReadRequest, ReadResponse } from './messages.ts';
import { fathomUrl } from './readout.ts';
import { SITES, siteKey } from './sites.ts';
import { targetFromUrl } from './target.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function showRead(res: ReadResponse) {
  const v = chipView({ kind: 'done', response: res });
  const here = $('here');
  here.replaceChildren();
  const h = document.createElement('h2');
  h.textContent = v.title.replace(/^Fathom · /, '');
  if (v.tone) h.className = v.tone;
  here.append(h);
  for (const line of v.lines) {
    const p = document.createElement('p');
    p.className = 'line';
    p.textContent = line;
    here.append(p);
  }
  if (v.href) {
    const a = document.createElement('a');
    a.className = 'open';
    a.href = v.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Open in Fathom ↗';
    here.append(a);
  }
}

async function readTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';
  const target = targetFromUrl(url);
  if (!target) {
    $('here').innerHTML = '<p class="muted">No Solana token in this tab’s address. Open a token on one of the supported sites, or paste a mint below.</p>';
  } else {
    const request: ReadRequest = { type: 'fathom:read', target };
    showRead(await chrome.runtime.sendMessage<ReadResponse>(request));
  }

  // The per-site switch, for the sites the chip runs on.
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return;
  }
  const site = SITES.find((s) => s.host === host);
  if (!site) return;
  const key = siteKey(host);
  const box = $<HTMLInputElement>('site');
  box.checked = (await chrome.storage.local.get(key))[key] !== false;
  $('site-label').textContent = `Show the chip on ${site.name}`;
  $('site-row').hidden = false;
  box.addEventListener('change', () => void chrome.storage.local.set({ [key]: box.checked }));
}

$('lookup').addEventListener('submit', (e) => {
  e.preventDefault();
  const mint = $<HTMLInputElement>('mint').value.trim();
  if (!MINT_RE.test(mint)) {
    $('lookup-error').textContent = 'That isn’t a Solana mint address.';
    return;
  }
  void chrome.tabs.create({ url: fathomUrl(mint) });
});

void readTab();
