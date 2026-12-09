import { describe, expect, it } from 'vitest';
import { arrow, tone, toneClass, withArrow } from './tone.ts';

describe('tone', () => {
  it('reads up, down and flat from the sign', () => {
    expect(tone(0.12)).toBe('up');
    expect(tone(-0.04)).toBe('down');
    expect(tone(0)).toBe('flat');
    expect(tone(0.0001)).toBe('flat');
  });

  it('has no tone without a number', () => {
    expect(tone(null)).toBeNull();
    expect(tone(undefined)).toBeNull();
    expect(tone(Number.NaN)).toBeNull();
  });

  it('takes its own flat band for dollar amounts', () => {
    expect(tone(0.004, 0.005)).toBe('flat');
    expect(tone(-3, 0.005)).toBe('down');
  });
});

describe('arrows and classes', () => {
  it('points mint up and rose down', () => {
    expect(arrow('up')).toBe('▲');
    expect(arrow('down')).toBe('▼');
    expect(arrow('flat')).toBe('');
    expect(arrow(null)).toBe('');
  });

  it('always carries num, plus the direction when there is one', () => {
    expect(toneClass(0.3)).toBe('num up');
    expect(toneClass(-0.3)).toBe('num down');
    expect(toneClass(0)).toBe('num flat');
    expect(toneClass(null)).toBe('num');
  });

  it('puts the arrow in front of the text', () => {
    expect(withArrow('+12%', 0.12)).toBe('▲ +12%');
    expect(withArrow('−4.1%', -0.041)).toBe('▼ −4.1%');
    expect(withArrow('0%', 0)).toBe('0%');
    expect(withArrow('n/a', null)).toBe('n/a');
  });
});
