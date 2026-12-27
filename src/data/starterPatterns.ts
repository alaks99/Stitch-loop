/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Pattern } from '../types/crochet';
import { compileRow } from '../utils/compiler';

export const STARTER_PATTERNS: Pattern[] = [
  {
    id: 'pattern-amigurumi-sphere',
    title: 'Amigurumi Magic Sphere',
    author: 'StitchLoop Studio',
    hookSize: '3.5 mm (E-4)',
    yarnWeight: 'DK / Worsted',
    isRoundMode: true,
    terminology: 'US',
    notes: 'Work in continuous spiral without joining. Place stitch marker in first stitch of round.',
    createdAt: Date.now() - 1000000,
    updatedAt: Date.now(),
    rows: [
      // Rnd 1: 6 sc in MR (6)
      compileRow([
        { id: '1-0', stitchId: 'mr', timestamp: 1 },
        { id: '1-1', stitchId: 'sc', timestamp: 2 },
        { id: '1-2', stitchId: 'sc', timestamp: 3 },
        { id: '1-3', stitchId: 'sc', timestamp: 4 },
        { id: '1-4', stitchId: 'sc', timestamp: 5 },
        { id: '1-5', stitchId: 'sc', timestamp: 6 },
        { id: '1-6', stitchId: 'sc', timestamp: 7 }
      ], 1, true),
      // Rnd 2: [inc] x 6 (12)
      compileRow([
        { id: '2-1', stitchId: 'inc', timestamp: 1 },
        { id: '2-2', stitchId: 'inc', timestamp: 2 },
        { id: '2-3', stitchId: 'inc', timestamp: 3 },
        { id: '2-4', stitchId: 'inc', timestamp: 4 },
        { id: '2-5', stitchId: 'inc', timestamp: 5 },
        { id: '2-6', stitchId: 'inc', timestamp: 6 }
      ], 2, true),
      // Rnd 3: [sc, inc] x 6 (18)
      compileRow([
        { id: '3-1', stitchId: 'sc', timestamp: 1 },
        { id: '3-2', stitchId: 'inc', timestamp: 2 },
        { id: '3-3', stitchId: 'sc', timestamp: 3 },
        { id: '3-4', stitchId: 'inc', timestamp: 4 },
        { id: '3-5', stitchId: 'sc', timestamp: 5 },
        { id: '3-6', stitchId: 'inc', timestamp: 6 },
        { id: '3-7', stitchId: 'sc', timestamp: 7 },
        { id: '3-8', stitchId: 'inc', timestamp: 8 },
        { id: '3-9', stitchId: 'sc', timestamp: 9 },
        { id: '3-10', stitchId: 'inc', timestamp: 10 },
        { id: '3-11', stitchId: 'sc', timestamp: 11 },
        { id: '3-12', stitchId: 'inc', timestamp: 12 }
      ], 3, true),
      // Rnd 4: [2 sc, inc] x 6 (24)
      compileRow([
        { id: '4-1', stitchId: 'sc', timestamp: 1 },
        { id: '4-2', stitchId: 'sc', timestamp: 2 },
        { id: '4-3', stitchId: 'inc', timestamp: 3 },
        { id: '4-4', stitchId: 'sc', timestamp: 4 },
        { id: '4-5', stitchId: 'sc', timestamp: 5 },
        { id: '4-6', stitchId: 'inc', timestamp: 6 },
        { id: '4-7', stitchId: 'sc', timestamp: 7 },
        { id: '4-8', stitchId: 'sc', timestamp: 8 },
        { id: '4-9', stitchId: 'inc', timestamp: 9 },
        { id: '4-10', stitchId: 'sc', timestamp: 10 },
        { id: '4-11', stitchId: 'sc', timestamp: 11 },
        { id: '4-12', stitchId: 'inc', timestamp: 12 },
        { id: '4-13', stitchId: 'sc', timestamp: 13 },
        { id: '4-14', stitchId: 'sc', timestamp: 14 },
        { id: '4-15', stitchId: 'inc', timestamp: 15 },
        { id: '4-16', stitchId: 'sc', timestamp: 16 },
        { id: '4-17', stitchId: 'sc', timestamp: 17 },
        { id: '4-18', stitchId: 'inc', timestamp: 18 }
      ], 4, true),
      // Rnd 5: sc in each st around (24)
      compileRow(
        Array.from({ length: 24 }, (_, i) => ({ id: `5-${i}`, stitchId: 'sc', timestamp: i })),
        5,
        true
      ),
      // Rnd 6: [2 sc, dec] x 6 (18)
      compileRow([
        { id: '6-1', stitchId: 'sc', timestamp: 1 },
        { id: '6-2', stitchId: 'sc', timestamp: 2 },
        { id: '6-3', stitchId: 'dec', timestamp: 3 },
        { id: '6-4', stitchId: 'sc', timestamp: 4 },
        { id: '6-5', stitchId: 'sc', timestamp: 5 },
        { id: '6-6', stitchId: 'dec', timestamp: 6 },
        { id: '6-7', stitchId: 'sc', timestamp: 7 },
        { id: '6-8', stitchId: 'sc', timestamp: 8 },
        { id: '6-9', stitchId: 'dec', timestamp: 9 },
        { id: '6-10', stitchId: 'sc', timestamp: 10 },
        { id: '6-11', stitchId: 'sc', timestamp: 11 },
        { id: '6-12', stitchId: 'dec', timestamp: 12 },
        { id: '6-13', stitchId: 'sc', timestamp: 13 },
        { id: '6-14', stitchId: 'sc', timestamp: 14 },
        { id: '6-15', stitchId: 'dec', timestamp: 15 },
        { id: '6-16', stitchId: 'sc', timestamp: 16 },
        { id: '6-17', stitchId: 'sc', timestamp: 17 },
        { id: '6-18', stitchId: 'dec', timestamp: 18 }
      ], 6, true),
      // Rnd 7: [sc, dec] x 6 (12)
      compileRow([
        { id: '7-1', stitchId: 'sc', timestamp: 1 },
        { id: '7-2', stitchId: 'dec', timestamp: 2 },
        { id: '7-3', stitchId: 'sc', timestamp: 3 },
        { id: '7-4', stitchId: 'dec', timestamp: 4 },
        { id: '7-5', stitchId: 'sc', timestamp: 5 },
        { id: '7-6', stitchId: 'dec', timestamp: 6 },
        { id: '7-7', stitchId: 'sc', timestamp: 7 },
        { id: '7-8', stitchId: 'dec', timestamp: 8 },
        { id: '7-9', stitchId: 'sc', timestamp: 9 },
        { id: '7-10', stitchId: 'dec', timestamp: 10 },
        { id: '7-11', stitchId: 'sc', timestamp: 11 },
        { id: '7-12', stitchId: 'dec', timestamp: 12 }
      ], 7, true),
      // Rnd 8: [dec] x 6, FO (6)
      compileRow([
        { id: '8-1', stitchId: 'dec', timestamp: 1 },
        { id: '8-2', stitchId: 'dec', timestamp: 2 },
        { id: '8-3', stitchId: 'dec', timestamp: 3 },
        { id: '8-4', stitchId: 'dec', timestamp: 4 },
        { id: '8-5', stitchId: 'dec', timestamp: 5 },
        { id: '8-6', stitchId: 'dec', timestamp: 6 },
        { id: '8-7', stitchId: 'fo', timestamp: 7 }
      ], 8, true)
    ]
  },
  {
    id: 'pattern-classic-granny',
    title: 'Classic 3-Round Granny Square',
    author: 'Traditional Motif',
    hookSize: '4.5 mm (7)',
    yarnWeight: 'Worsted (#4)',
    isRoundMode: true,
    terminology: 'US',
    notes: 'Chain 3 at beginning of round counts as 1 double crochet.',
    createdAt: Date.now() - 500000,
    updatedAt: Date.now(),
    rows: [
      // Rnd 1: MR, ch 3, 2 dc, ch 2, [3 dc, ch 2] x 3, sl st
      compileRow([
        { id: 'g1-1', stitchId: 'mr', timestamp: 1 },
        { id: 'g1-2', stitchId: 'ch', timestamp: 2 },
        { id: 'g1-3', stitchId: 'ch', timestamp: 3 },
        { id: 'g1-4', stitchId: 'ch', timestamp: 4 },
        { id: 'g1-5', stitchId: 'dc', timestamp: 5 },
        { id: 'g1-6', stitchId: 'dc', timestamp: 6 },
        { id: 'g1-7', stitchId: 'ch', timestamp: 7 },
        { id: 'g1-8', stitchId: 'ch', timestamp: 8 },
        // [3 dc, ch 2] x 3
        { id: 'g1-9', stitchId: 'dc', timestamp: 9 },
        { id: 'g1-10', stitchId: 'dc', timestamp: 10 },
        { id: 'g1-11', stitchId: 'dc', timestamp: 11 },
        { id: 'g1-12', stitchId: 'ch', timestamp: 12 },
        { id: 'g1-13', stitchId: 'ch', timestamp: 13 },
        { id: 'g1-14', stitchId: 'dc', timestamp: 14 },
        { id: 'g1-15', stitchId: 'dc', timestamp: 15 },
        { id: 'g1-16', stitchId: 'dc', timestamp: 16 },
        { id: 'g1-17', stitchId: 'ch', timestamp: 17 },
        { id: 'g1-18', stitchId: 'ch', timestamp: 18 },
        { id: 'g1-19', stitchId: 'dc', timestamp: 19 },
        { id: 'g1-20', stitchId: 'dc', timestamp: 20 },
        { id: 'g1-21', stitchId: 'dc', timestamp: 21 },
        { id: 'g1-22', stitchId: 'ch', timestamp: 22 },
        { id: 'g1-23', stitchId: 'ch', timestamp: 23 },
        { id: 'g1-24', stitchId: 'slst', timestamp: 24 }
      ], 1, true),
      // Rnd 2: sl st to corner, ch 3, 2 dc, ch 2, 3 dc, ch 1, [3 dc, ch 2, 3 dc, ch 1] x 3, sl st
      compileRow([
        { id: 'g2-1', stitchId: 'slst', timestamp: 1 },
        { id: 'g2-2', stitchId: 'ch', timestamp: 2 },
        { id: 'g2-3', stitchId: 'ch', timestamp: 3 },
        { id: 'g2-4', stitchId: 'ch', timestamp: 4 },
        { id: 'g2-5', stitchId: 'dc', timestamp: 5 },
        { id: 'g2-6', stitchId: 'dc', timestamp: 6 },
        { id: 'g2-7', stitchId: 'ch', timestamp: 7 },
        { id: 'g2-8', stitchId: 'ch', timestamp: 8 },
        { id: 'g2-9', stitchId: 'dc', timestamp: 9 },
        { id: 'g2-10', stitchId: 'dc', timestamp: 10 },
        { id: 'g2-11', stitchId: 'dc', timestamp: 11 },
        { id: 'g2-12', stitchId: 'ch', timestamp: 12 },
        // corner 2
        { id: 'g2-13', stitchId: 'dc', timestamp: 13 },
        { id: 'g2-14', stitchId: 'dc', timestamp: 14 },
        { id: 'g2-15', stitchId: 'dc', timestamp: 15 },
        { id: 'g2-16', stitchId: 'ch', timestamp: 16 },
        { id: 'g2-17', stitchId: 'ch', timestamp: 17 },
        { id: 'g2-18', stitchId: 'dc', timestamp: 18 },
        { id: 'g2-19', stitchId: 'dc', timestamp: 19 },
        { id: 'g2-20', stitchId: 'dc', timestamp: 20 },
        { id: 'g2-21', stitchId: 'ch', timestamp: 21 },
        // corner 3
        { id: 'g2-22', stitchId: 'dc', timestamp: 22 },
        { id: 'g2-23', stitchId: 'dc', timestamp: 23 },
        { id: 'g2-24', stitchId: 'dc', timestamp: 24 },
        { id: 'g2-25', stitchId: 'ch', timestamp: 25 },
        { id: 'g2-26', stitchId: 'ch', timestamp: 26 },
        { id: 'g2-27', stitchId: 'dc', timestamp: 27 },
        { id: 'g2-28', stitchId: 'dc', timestamp: 28 },
        { id: 'g2-29', stitchId: 'dc', timestamp: 29 },
        { id: 'g2-30', stitchId: 'ch', timestamp: 30 },
        // corner 4
        { id: 'g2-31', stitchId: 'dc', timestamp: 31 },
        { id: 'g2-32', stitchId: 'dc', timestamp: 32 },
        { id: 'g2-33', stitchId: 'dc', timestamp: 33 },
        { id: 'g2-34', stitchId: 'ch', timestamp: 34 },
        { id: 'g2-35', stitchId: 'ch', timestamp: 35 },
        { id: 'g2-36', stitchId: 'dc', timestamp: 36 },
        { id: 'g2-37', stitchId: 'dc', timestamp: 37 },
        { id: 'g2-38', stitchId: 'dc', timestamp: 38 },
        { id: 'g2-39', stitchId: 'ch', timestamp: 39 },
        { id: 'g2-40', stitchId: 'slst', timestamp: 40 },
        { id: 'g2-41', stitchId: 'fo', timestamp: 41 }
      ], 2, true)
    ]
  },
  {
    id: 'pattern-ribbed-scarf',
    title: 'Textured Ribbed Scarf Foundation',
    author: 'StitchLoop Studio',
    hookSize: '5.0 mm (H-8)',
    yarnWeight: 'Aran / Heavy Worsted',
    isRoundMode: false,
    terminology: 'US',
    notes: 'Working in Back Loop Only (BLO) gives a stretchy knit-like ribbing effect.',
    createdAt: Date.now() - 200000,
    updatedAt: Date.now(),
    rows: [
      // Row 1: ch 16, turn
      compileRow([
        ...Array.from({ length: 16 }, (_, i) => ({ id: `r1-${i}`, stitchId: 'ch', timestamp: i })),
        { id: 'r1-turn', stitchId: 'turn', timestamp: 17 }
      ], 1, false),
      // Row 2: ch 1, 15 sc, turn
      compileRow([
        { id: 'r2-ch', stitchId: 'ch', timestamp: 0 },
        ...Array.from({ length: 15 }, (_, i) => ({ id: `r2-${i}`, stitchId: 'sc', timestamp: i + 1 })),
        { id: 'r2-turn', stitchId: 'turn', timestamp: 17 }
      ], 2, false),
      // Row 3: ch 1, 15 sc in BLO, turn
      compileRow([
        { id: 'r3-ch', stitchId: 'ch', timestamp: 0 },
        ...Array.from({ length: 15 }, (_, i) => ({
          id: `r3-${i}`,
          stitchId: 'sc',
          timestamp: i + 1,
          modifier: 'blo' as const
        })),
        { id: 'r3-turn', stitchId: 'turn', timestamp: 17 }
      ], 3, false),
      // Row 4: ch 1, 15 sc in BLO, turn
      compileRow([
        { id: 'r4-ch', stitchId: 'ch', timestamp: 0 },
        ...Array.from({ length: 15 }, (_, i) => ({
          id: `r4-${i}`,
          stitchId: 'sc',
          timestamp: i + 1,
          modifier: 'blo' as const
        })),
        { id: 'r4-turn', stitchId: 'turn', timestamp: 17 }
      ], 4, false)
    ]
  }
];
