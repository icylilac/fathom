import { describe, expect, it } from 'vitest';
import { GO_TO } from './shortcuts.ts';
import { EXTENSION_PATH, isExtensionPath } from './extensionUrl.ts';

describe('the extension page', () => {
  it('lives at /extension, with or without a trailing slash', () => {
    expect(isExtensionPath('/extension')).toBe(true);
    expect(isExtensionPath('/extension/')).toBe(true);
    expect(isExtensionPath('/extensions')).toBe(false);
  });

  it('is where g e goes', () => {
    expect(GO_TO.find((g) => g.key === 'e')?.path).toBe(EXTENSION_PATH);
  });
});
