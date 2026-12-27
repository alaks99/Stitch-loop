import {describe, it, expect} from 'vitest';
import {compileRow, generatePatternExport} from '../compiler';
import {RecordedStitch} from '../../types/crochet';

function mk(
  stitchId: string,
  idx: number,
  modifier?: 'blo' | 'flo' | 'same_st' | null,
  sameStGroupId?: string
): RecordedStitch {
  return {
    id: `${stitchId}-${idx}`,
    stitchId,
    timestamp: idx,
    modifier: modifier ?? null,
    sameStGroupId,
  };
}

describe('compileRow', () => {
  it('handles empty rows for both flat rows and rounds', () => {
    const flat = compileRow([], 1, false);
    expect(flat.textUS).toBe('Row 1: Empty');
    expect(flat.textUK).toBe('Row 1: Empty');
    expect(flat.totalStitches).toBe(0);
    expect(flat.steps).toHaveLength(0);

    const round = compileRow([], 3, true);
    expect(round.textUS).toBe('Rnd 3: Empty');
    expect(round.textUK).toBe('Rnd 3: Empty');
  });

  it('performs run-length compression on consecutive identical stitches', () => {
    const raw = [mk('sc', 1), mk('sc', 2), mk('sc', 3), mk('inc', 4), mk('dc', 5), mk('dc', 6)];
    const compiled = compileRow(raw, 2, false);

    expect(compiled.textUS).toBe('Row 2: 3 sc, inc, 2 dc (7 sts)');
    expect(compiled.textUK).toBe('Row 2: 3 dc, inc, 2 tr (7 sts)');
    expect(compiled.totalStitches).toBe(7);
    expect(compiled.steps.map(s => s.labelUS)).toEqual(['3 sc', 'inc', '2 dc']);
  });

  it('formats chains, turn, magic ring, and fasten off properly', () => {
    const foundation = compileRow(
      [mk('ch', 1), mk('ch', 2), mk('ch', 3), mk('turn', 4)],
      1,
      false
    );
    expect(foundation.textUS).toBe('Row 1: ch 3, turn (3 sts)');
    expect(foundation.totalStitches).toBe(3);

    const singleCh = compileRow([mk('ch', 1)], 1, false);
    expect(singleCh.textUS).toBe('Row 1: ch 1 (1 sts)');

    const endRound = compileRow([mk('mr', 1), mk('sc', 2), mk('sc', 3), mk('fo', 4)], 1, true);
    expect(endRound.textUS).toBe('Rnd 1: mr, 2 sc, fasten off (2 sts)');
    expect(endRound.totalStitches).toBe(2);
  });

  it('handles BLO and FLO modifiers without merging across different modifiers', () => {
    const raw = [
      mk('sc', 1, 'blo'),
      mk('sc', 2, 'blo'),
      mk('sc', 3, null),
      mk('hdc', 4, 'flo'),
      mk('hdc', 5, 'flo'),
    ];
    const compiled = compileRow(raw, 3, false);

    expect(compiled.textUS).toBe('Row 3: 2 sc in BLO, sc, 2 hdc in FLO (5 sts)');
    expect(compiled.textUK).toBe('Row 3: 2 dc in BLO, dc, 2 htr in FLO (5 sts)');
    expect(compiled.steps).toHaveLength(3);
  });

  it('groups same_st stitches in parentheses followed by "in same st"', () => {
    const corner = [
      mk('dc', 1, 'same_st', 'g1'),
      mk('dc', 2, 'same_st', 'g1'),
      mk('ch', 3, 'same_st', 'g1'),
      mk('dc', 4, 'same_st', 'g1'),
      mk('dc', 5, 'same_st', 'g1'),
    ];
    const compiled = compileRow(corner, 1, false);

    expect(compiled.textUS).toBe('Row 1: (2 dc, ch 1, 2 dc) in same st (5 sts)');
    expect(compiled.textUK).toBe('Row 1: (2 tr, ch 1, 2 tr) in same st (5 sts)');
    expect(compiled.steps).toHaveLength(1);
    expect(compiled.steps[0].stitchId).toBe('same_st_group');
    expect(compiled.steps[0].stitchesConsumed).toBe(1);
    expect(compiled.steps[0].stitchesYielded).toBe(5);
    expect(compiled.steps[0].speechUS).toContain('in same stitch');
  });

  it('keeps consecutive same_st groups separate when sameStGroupId differs', () => {
    const raw = [
      mk('dc', 1, 'same_st', 'g1'),
      mk('dc', 2, 'same_st', 'g1'),
      mk('dc', 3, 'same_st', 'g1'),
      mk('hdc', 4, 'same_st', 'g2'),
      mk('hdc', 5, 'same_st', 'g2'),
    ];
    const compiled = compileRow(raw, 4, false);

    expect(compiled.textUS).toBe('Row 4: (3 dc) in same st, (2 hdc) in same st (5 sts)');
    expect(compiled.steps).toHaveLength(2);
    expect(compiled.steps[0].stitchesConsumed).toBe(1);
    expect(compiled.steps[1].stitchesConsumed).toBe(1);
  });

  it('groups legacy same_st stitches without sameStGroupId contiguously', () => {
    const raw = [
      mk('sc', 1, 'same_st'),
      mk('hdc', 2, 'same_st'),
      mk('dc', 3, 'same_st'),
      mk('sc', 4, null),
    ];
    const compiled = compileRow(raw, 2, false);

    expect(compiled.textUS).toBe('Row 2: (sc, hdc, dc) in same st, sc (4 sts)');
    expect(compiled.steps).toHaveLength(2);
  });

  it('detects repeating motifs including [sc, inc] x 6', () => {
    const raw: RecordedStitch[] = [];
    for (let i = 0; i < 6; i++) {
      raw.push(mk('sc', i * 2));
      raw.push(mk('inc', i * 2 + 1));
    }
    const compiled = compileRow(raw, 3, true);

    expect(compiled.textUS).toBe('Rnd 3: [sc, inc] x 6 (18 sts)');
    expect(compiled.totalStitches).toBe(18);
    expect(compiled.steps).toHaveLength(1);
    expect(compiled.steps[0].isRepeatBlock).toBe(true);
    expect(compiled.steps[0].repeatTimes).toBe(6);
  });

  it('compresses repeating motifs containing identical same_st groups', () => {
    const raw = [
      mk('sc', 1),
      mk('dc', 2, 'same_st', 'g1'),
      mk('ch', 3, 'same_st', 'g1'),
      mk('dc', 4, 'same_st', 'g1'),
      mk('sc', 5),
      mk('dc', 6, 'same_st', 'g2'),
      mk('ch', 7, 'same_st', 'g2'),
      mk('dc', 8, 'same_st', 'g2'),
    ];
    const compiled = compileRow(raw, 2, false);

    expect(compiled.textUS).toBe('Row 2: [sc, (dc, ch 1, dc) in same st] x 2 (8 sts)');
  });

  it('does NOT falsely merge distinct same_st groups as a repeating motif', () => {
    const raw = [
      mk('sc', 1),
      mk('dc', 2, 'same_st', 'g1'),
      mk('dc', 3, 'same_st', 'g1'),
      mk('sc', 4),
      mk('hdc', 5, 'same_st', 'g2'),
      mk('hdc', 6, 'same_st', 'g2'),
    ];
    const compiled = compileRow(raw, 2, false);

    expect(compiled.textUS).toBe('Row 2: sc, (2 dc) in same st, sc, (2 hdc) in same st (6 sts)');
    expect(compiled.steps).toHaveLength(4);
  });

  it('calculates consumed and yielded counts accurately for shaping stitches', () => {
    const raw = [mk('sc', 1), mk('dec', 2), mk('dc_inc', 3), mk('dc2tog', 4)];
    const compiled = compileRow(raw, 5, false);

    // Yield: 1 + 1 + 2 + 1 = 5
    expect(compiled.totalStitches).toBe(5);
    // Consumed: 1 + 2 + 1 + 2 = 6
    const consumed = compiled.steps.reduce((sum, s) => sum + s.stitchesConsumed, 0);
    expect(consumed).toBe(6);
  });
});

describe('generatePatternExport', () => {
  it('exports Markdown in US or UK terminology with metadata and notes', () => {
    const rows = [
      compileRow([mk('ch', 1), mk('ch', 2), mk('turn', 3)], 1, false),
      compileRow([mk('sc', 1), mk('dc', 2)], 2, false),
    ];

    const mdUS = generatePatternExport('Coaster', rows, 'US', '4.0 mm', 'Cotton', 'Keep tension even');
    expect(mdUS).toContain('# Coaster');
    expect(mdUS).toContain('**Hook:** 4.0 mm | **Yarn:** Cotton | **Terms:** US');
    expect(mdUS).toContain('*Notes: Keep tension even*');
    expect(mdUS).toContain('Row 2: sc, dc (2 sts)');

    const mdUK = generatePatternExport('Coaster', rows, 'UK', '4.0 mm', 'Cotton');
    expect(mdUK).toContain('**Terms:** UK');
    expect(mdUK).toContain('Row 2: dc, tr (2 sts)');
  });
});
