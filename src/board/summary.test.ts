import { describe, expect, it } from 'vitest';
import { analysis, trending } from './__fixtures__/make.ts';
import { boardRow } from './row.ts';
import { boardSummary, median } from './summary.ts';

describe('median', () => {
  it('takes the middle value, or the mean of the middle two', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('boardSummary', () => {
  it('counts trusted rows that are mostly underwater and finds the deepest', () => {
    const deep = boardRow(
      trending('deep'),
      analysis(1, [
        [400, 2],
        [50, 0.5],
      ]),
    );
    const shallow = boardRow(
      trending('shallow'),
      analysis(1, [
        [100, 2],
        [300, 0.5],
      ]),
    );
    // 1 token out of 1,000,000 priced: low coverage, so it doesn't count even though it's all underwater.
    const thin = boardRow(trending('thin'), analysis(1, [[1, 9]], 1_000_000));
    const s = boardSummary([deep, shallow, thin]);
    expect(thin.confidence).toBe('low');
    expect(s).toMatchObject({ read: 3, trusted: 2, mostlyUnderwater: 1 });
    expect(s.deepest?.token.mint).toBe('deep');
    expect(s.medianGap).toBeCloseTo((deep.gap! + shallow.gap!) / 2);
  });

  it('is empty before anything is read', () => {
    expect(boardSummary([])).toEqual({ read: 0, trusted: 0, mostlyUnderwater: 0, medianGap: null, deepest: null });
  });
});
