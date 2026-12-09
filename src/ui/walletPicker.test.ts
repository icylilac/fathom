import { describe, expect, it } from 'vitest';
import { OPEN_EVENT, openWalletPicker } from './walletPicker.ts';

describe('openWalletPicker', () => {
  it('sends the open event to the page', () => {
    const target = new EventTarget();
    let opened = 0;
    target.addEventListener(OPEN_EVENT, () => opened++);
    openWalletPicker(target);
    expect(opened).toBe(1);
  });
});
