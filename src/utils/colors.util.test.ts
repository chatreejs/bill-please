import { describe, expect, it } from 'vitest';

import { getPastelColor } from './colors.util';

describe('getPastelColor', () => {
  it('gives the light tint and deep shade of a preset color', () => {
    expect(getPastelColor('green')).toEqual({
      background: '#d9f7be',
      color: '#389e0d',
    });
  });
});
