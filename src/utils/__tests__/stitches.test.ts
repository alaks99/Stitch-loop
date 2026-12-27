import {describe, it, expect} from 'vitest';
import {STITCH_DEFINITIONS, STITCH_MAP, getStitchDefinition} from '../stitches';

describe('stitches registry', () => {
  it('contains all 13 standard stitches across basic, shaping, and structural categories', () => {
    expect(STITCH_DEFINITIONS).toHaveLength(13);
    expect(STITCH_DEFINITIONS.filter(s => s.category === 'basic')).toHaveLength(6);
    expect(STITCH_DEFINITIONS.filter(s => s.category === 'shaping')).toHaveLength(4);
    expect(STITCH_DEFINITIONS.filter(s => s.category === 'structural')).toHaveLength(3);
  });

  it('defines non-empty symbols, abbreviations, speech phrases, and unique default keys', () => {
    const keys = new Set<string>();
    for (const def of STITCH_DEFINITIONS) {
      expect(def.abbrevUS.length).toBeGreaterThan(0);
      expect(def.abbrevUK.length).toBeGreaterThan(0);
      expect(def.symbol.length).toBeGreaterThan(0);
      expect(def.speechUS.length).toBeGreaterThan(0);
      expect(def.speechUK.length).toBeGreaterThan(0);
      expect(def.stitchesConsumed).toBeGreaterThanOrEqual(0);
      expect(def.stitchesYielded).toBeGreaterThanOrEqual(0);
      expect(STITCH_MAP.get(def.id)).toBe(def);

      if (def.defaultKey) {
        expect(keys.has(def.defaultKey)).toBe(false);
        keys.add(def.defaultKey);
      }
    }
  });

  it('maps US single crochet to UK double crochet and US double crochet to UK treble', () => {
    const sc = getStitchDefinition('sc');
    expect(sc.abbrevUS).toBe('sc');
    expect(sc.abbrevUK).toBe('dc');

    const dc = getStitchDefinition('dc');
    expect(dc.abbrevUS).toBe('dc');
    expect(dc.abbrevUK).toBe('tr');
  });

  it('returns dedicated display metadata for same_st_group and repeat_block', () => {
    const sameGroup = getStitchDefinition('same_st_group');
    expect(sameGroup.symbol).toBe('( )');
    expect(sameGroup.name).toBe('Same Stitch');

    const repeatBlock = getStitchDefinition('repeat_block');
    expect(repeatBlock.symbol).toBe('[ ]');
    expect(repeatBlock.name).toBe('Repeat Sequence');
  });

  it('returns a safe fallback definition for unknown stitch IDs', () => {
    const custom = getStitchDefinition('bobble');
    expect(custom.id).toBe('bobble');
    expect(custom.abbrevUS).toBe('bobble');
    expect(custom.symbol).toBe('•');
  });
});
