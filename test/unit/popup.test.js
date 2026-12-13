import { describe, expect, it } from 'vitest';

import { poiPopupHtml } from '../../dev/src/popup.js';

describe('poiPopupHtml', () => {
  it('renders a name, kind label and formatted elevation', () => {
    expect(poiPopupHtml({ kind: 'viewpoint', name: 'Eagle Peak', ele: '2345' })).toBe(
      '<strong>Eagle Peak</strong><br>Viewpoint · 2,345 m',
    );
  });

  it('uses the kind label as the title when there is no name', () => {
    expect(poiPopupHtml({ kind: 'hut', ele: '12' })).toBe('<strong>Hut</strong><br>12 m');
  });

  it('omits the detail line when there is only a title', () => {
    expect(poiPopupHtml({ kind: 'viewpoint', name: 'Eagle Peak' })).toBe(
      '<strong>Eagle Peak</strong><br>Viewpoint',
    );
  });

  it('maps curated kind labels', () => {
    expect(poiPopupHtml({ kind: 'pass' })).toBe('<strong>Mountain pass</strong>');
    expect(poiPopupHtml({ kind: 'ferry' })).toBe('<strong>Ferry terminal</strong>');
    expect(poiPopupHtml({ kind: 'skiing' })).toBe('<strong>Ski resort</strong>');
  });

  it('prettifies unknown kinds', () => {
    expect(poiPopupHtml({ kind: 'hot_spring' })).toBe('<strong>Hot spring</strong>');
    expect(poiPopupHtml({ kind: 'view-point' })).toBe('<strong>View point</strong>');
  });

  it('escapes names, kind labels and raw elevations', () => {
    expect(poiPopupHtml({ kind: 'r&d', name: 'A & <B>', ele: 'about <2000>' })).toBe(
      '<strong>A &amp; &lt;B&gt;</strong><br>R&amp;d · about &lt;2000&gt;',
    );
  });

  it('falls back to a generic title for empty properties', () => {
    expect(poiPopupHtml({})).toBe('<strong>Point of interest</strong>');
    expect(poiPopupHtml(undefined)).toBe('<strong>Point of interest</strong>');
  });

  it('handles malformed elevation strings without a unit', () => {
    expect(poiPopupHtml({ kind: 'viewpoint', name: 'Eagle Peak', ele: 'approx 2000' })).toBe(
      '<strong>Eagle Peak</strong><br>Viewpoint · approx 2000',
    );
  });

  it('accepts units, decimals and negative values', () => {
    expect(poiPopupHtml({ kind: 'hut', ele: ' 2345.5 m ' })).toBe(
      '<strong>Hut</strong><br>2,345.5 m',
    );
    expect(poiPopupHtml({ kind: 'hut', ele: '-3 metres' })).toBe('<strong>Hut</strong><br>-3 m');
  });
});
