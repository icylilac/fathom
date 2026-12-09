import { describe, expect, it } from 'vitest';
import { basisCoverage, confidence } from '../basis/coverage.ts';
import type { Position } from '../basis/types.ts';
import { coverageBanner, dataNotes } from './notes.ts';

const pos = (amount: number, priced = true): Position => ({
  wallet: String(amount),
  amount,
  amountSource: 'tape',
  avgBuyUsd: priced ? 1 : null,
  basisSource: priced ? 'tape' : null,
  label: null,
});

function input(positions: Position[], extra: Partial<Parameters<typeof dataNotes>[0]> = {}) {
  const coverage = basisCoverage(positions, 1000);
  return {
    positions,
    coverage,
    confidence: confidence(coverage),
    tape: { trades: 120, pages: 25, truncated: true, from: 0, to: 30 * 86400, oldest: Date.UTC(2026, 11, 1), newest: Date.UTC(2026, 11, 3), minTradeUsd: 10 },
    sources: { holders: 40, traders: null },
    reconciled: { capped: 2, scale: 0.5 },
    unseenSellers: 7,
    calls: 29,
    ...extra,
  };
}

describe('coverageBanner', () => {
  it('says nothing when coverage is good', () => {
    expect(coverageBanner(input([pos(400)]))).toBeNull();
  });

  it('warns on partial and low coverage with the share', () => {
    expect(coverageBanner(input([pos(100)]))).toMatchObject({ level: 'partial', title: expect.stringContaining('10%') });
    expect(coverageBanner(input([pos(10)]))).toMatchObject({ level: 'low', title: expect.stringContaining('1.0%') });
  });

  it('explains when nothing could be priced', () => {
    expect(coverageBanner(input([pos(500, false)]))).toMatchObject({ level: 'low', title: 'No buy prices found' });
  });
});

describe('dataNotes', () => {
  it('names every source, gap and adjustment', () => {
    const notes = dataNotes(input([pos(100), pos(300, false)])).join('\n');
    expect(notes).toMatch(/from CoinGecko top holders/);
    expect(notes).toMatch(/30% of supply sits in wallets we found but cannot price/);
    expect(notes).toMatch(/Top traders were not available/);
    expect(notes).toMatch(/stopped at 25 pages/);
    expect(notes).toMatch(/7 wallets sold tokens bought before the tape starts/);
    expect(notes).toMatch(/2 capped, the rest scaled by 0.50/);
    expect(notes).toMatch(/29 CoinGecko calls/);
  });

  it('describes an empty tape', () => {
    const notes = dataNotes(
      input([], { tape: { trades: 0, pages: 1, truncated: false, from: 0, to: 30 * 86400, oldest: null, newest: null, minTradeUsd: 10 } }),
    );
    expect(notes.join('\n')).toMatch(/no trades over \$10 in the last 30 days/);
  });
});

describe('the wording', () => {
  it('calls the average buy price the avg entry, never the waterline', () => {
    const cases = [input([]), input([pos(10)]), input([pos(100), pos(100), pos(100, false)])];
    for (const c of cases) {
      const b = coverageBanner(c);
      if (b) expect(`${b.title} ${b.body}`).not.toMatch(/waterline/i);
      for (const n of dataNotes(c)) expect(n).not.toMatch(/waterline/i);
    }
    expect(coverageBanner(input([]))?.body).toContain("holders' avg entry");
  });
});
