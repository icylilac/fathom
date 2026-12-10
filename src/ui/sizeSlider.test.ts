import { describe, expect, it } from 'vitest';
import { shareOfPosition, sizeToSlider, sliderMax, sliderToSize, snapSize, SLIDER_STEPS } from './sizeSlider.ts';

describe('size slider', () => {
  it('runs on a log track from $10 to $1m', () => {
    expect(sliderToSize(0)).toBe(10);
    expect(sliderToSize(SLIDER_STEPS)).toBe(1_000_000);
    expect(sliderToSize(SLIDER_STEPS / 2)).toBe(3200);
    expect(sliderToSize(-5)).toBe(10);
  });

  it('maps sizes back onto the track', () => {
    expect(sizeToSlider(10)).toBe(0);
    expect(sizeToSlider(1000)).toBe(400);
    expect(sizeToSlider(1e9)).toBe(SLIDER_STEPS);
    expect(sliderToSize(sizeToSlider(25_000))).toBe(25_000);
  });

  it('reaches further when your position is bigger than $1m', () => {
    expect(sliderMax(null)).toBe(1_000_000);
    expect(sliderMax(4_200_000)).toBe(10_000_000);
    expect(sliderToSize(SLIDER_STEPS, sliderMax(4_200_000))).toBe(10_000_000);
  });

  it('snaps onto a marked size near the thumb', () => {
    const marks = [100, 1000, 10_000, 4321];
    expect(snapSize(sizeToSlider(1000) + 5, marks)).toBe(1000);
    expect(snapSize(sizeToSlider(4321) - 3, marks)).toBe(4321);
    expect(snapSize(sizeToSlider(2000), marks)).toBe(2000);
  });

  it('says how much of your position a size is', () => {
    expect(shareOfPosition(250, 1000)).toBe(0.25);
    expect(shareOfPosition(5000, 1000)).toBe(1);
    expect(shareOfPosition(250, null)).toBeNull();
  });
});
