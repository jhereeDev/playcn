import { accentSet, contrast, luminance, mix, parseHex, toHex } from './color';

it('parses and prints hex colours', () => {
  expect(parseHex('#abc')).toEqual([170, 187, 204]);
  expect(parseHex('5AA9FF')).toEqual([90, 169, 255]);
  expect(parseHex('#12345')).toBeNull();
  expect(parseHex('red')).toBeNull();
  expect(toHex([90, 169, 255])).toBe('#5AA9FF');
  expect(toHex([300, -4, 12.6])).toBe('#FF000D');
});

it('mixes towards another colour', () => {
  expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  expect(mix('#5AA9FF', '#000000', 0)).toBe('#5AA9FF');
  expect(mix('nope', '#000000', 0.5)).toBe('nope');
});

it('measures contrast the WCAG way', () => {
  expect(luminance('#FFFFFF')).toBeCloseTo(1);
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21);
  expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
});

it('derives an edge and a wash from one accent', () => {
  const a = accentSet('#5aa9ff', '#FFFFFF');
  expect(a.accent).toBe('#5AA9FF');
  expect(luminance(a.accentEdge)).toBeLessThan(luminance(a.accent));
  expect(luminance(a.accentSoft)).toBeGreaterThan(luminance(a.accent));
  expect(accentSet('junk', '#FFFFFF').accent).toBe('#FFC72C');
});
