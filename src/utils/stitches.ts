/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StitchDefinition } from '../types/crochet';

export const STITCH_DEFINITIONS: StitchDefinition[] = [
  {
    id: 'ch',
    name: 'Chain',
    abbrevUS: 'ch',
    abbrevUK: 'ch',
    fullNameUS: 'Chain Stitch',
    fullNameUK: 'Chain Stitch',
    symbol: '○',
    category: 'basic',
    defaultKey: '1',
    stitchesConsumed: 0,
    stitchesYielded: 1,
    speechUS: 'chain',
    speechUK: 'chain',
    colorClass: 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
  },
  {
    id: 'slst',
    name: 'Slip Stitch',
    abbrevUS: 'sl st',
    abbrevUK: 'ss',
    fullNameUS: 'Slip Stitch',
    fullNameUK: 'Slip Stitch',
    symbol: '●',
    category: 'basic',
    defaultKey: '2',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: 'slip stitch',
    speechUK: 'slip stitch',
    colorClass: 'bg-stone-100 text-stone-900 border-stone-300 hover:bg-stone-200'
  },
  {
    id: 'sc',
    name: 'Single Crochet',
    abbrevUS: 'sc',
    abbrevUK: 'dc',
    fullNameUS: 'Single Crochet',
    fullNameUK: 'Double Crochet',
    symbol: '+',
    category: 'basic',
    defaultKey: '3',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: 'single crochet',
    speechUK: 'double crochet',
    colorClass: 'bg-orange-100 text-orange-950 border-orange-300 hover:bg-orange-200'
  },
  {
    id: 'hdc',
    name: 'Half Double Crochet',
    abbrevUS: 'hdc',
    abbrevUK: 'htr',
    fullNameUS: 'Half Double Crochet',
    fullNameUK: 'Half Treble Crochet',
    symbol: 'T',
    category: 'basic',
    defaultKey: '4',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: 'half double crochet',
    speechUK: 'half treble',
    colorClass: 'bg-rose-100 text-rose-950 border-rose-300 hover:bg-rose-200'
  },
  {
    id: 'dc',
    name: 'Double Crochet',
    abbrevUS: 'dc',
    abbrevUK: 'tr',
    fullNameUS: 'Double Crochet',
    fullNameUK: 'Treble Crochet',
    symbol: '†',
    category: 'basic',
    defaultKey: '5',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: 'double crochet',
    speechUK: 'treble crochet',
    colorClass: 'bg-pink-100 text-pink-950 border-pink-300 hover:bg-pink-200'
  },
  {
    id: 'tr',
    name: 'Treble Crochet',
    abbrevUS: 'tr',
    abbrevUK: 'dtr',
    fullNameUS: 'Treble Crochet',
    fullNameUK: 'Double Treble Crochet',
    symbol: '‡',
    category: 'basic',
    defaultKey: '6',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: 'treble crochet',
    speechUK: 'double treble',
    colorClass: 'bg-purple-100 text-purple-950 border-purple-300 hover:bg-purple-200'
  },
  {
    id: 'inc',
    name: 'Single Crochet Increase',
    abbrevUS: 'inc',
    abbrevUK: 'inc',
    fullNameUS: '2 sc in same st (Increase)',
    fullNameUK: '2 dc in same st (Increase)',
    symbol: '∨',
    category: 'shaping',
    defaultKey: '7',
    stitchesConsumed: 1,
    stitchesYielded: 2,
    speechUS: 'increase',
    speechUK: 'increase',
    colorClass: 'bg-emerald-100 text-emerald-950 border-emerald-300 hover:bg-emerald-200'
  },
  {
    id: 'dec',
    name: 'Single Crochet Decrease',
    abbrevUS: 'dec',
    abbrevUK: 'dec',
    fullNameUS: 'sc2tog (Decrease)',
    fullNameUK: 'dc2tog (Decrease)',
    symbol: '∧',
    category: 'shaping',
    defaultKey: '8',
    stitchesConsumed: 2,
    stitchesYielded: 1,
    speechUS: 'decrease',
    speechUK: 'decrease',
    colorClass: 'bg-teal-100 text-teal-950 border-teal-300 hover:bg-teal-200'
  },
  {
    id: 'dc_inc',
    name: 'Double Crochet Increase',
    abbrevUS: 'dc inc',
    abbrevUK: 'tr inc',
    fullNameUS: '2 dc in same st',
    fullNameUK: '2 tr in same st',
    symbol: '∨†',
    category: 'shaping',
    defaultKey: '9',
    stitchesConsumed: 1,
    stitchesYielded: 2,
    speechUS: 'double crochet increase',
    speechUK: 'treble increase',
    colorClass: 'bg-lime-100 text-lime-950 border-lime-300 hover:bg-lime-200'
  },
  {
    id: 'dc2tog',
    name: 'Double Crochet Decrease',
    abbrevUS: 'dc2tog',
    abbrevUK: 'tr2tog',
    fullNameUS: 'dc 2 together',
    fullNameUK: 'tr 2 together',
    symbol: '∧†',
    category: 'shaping',
    defaultKey: '0',
    stitchesConsumed: 2,
    stitchesYielded: 1,
    speechUS: 'double crochet decrease',
    speechUK: 'treble decrease',
    colorClass: 'bg-cyan-100 text-cyan-950 border-cyan-300 hover:bg-cyan-200'
  },
  {
    id: 'mr',
    name: 'Magic Ring',
    abbrevUS: 'mr',
    abbrevUK: 'mr',
    fullNameUS: 'Magic Ring / Adjustable Loop',
    fullNameUK: 'Magic Ring',
    symbol: '◎',
    category: 'structural',
    defaultKey: 'm',
    stitchesConsumed: 0,
    stitchesYielded: 0,
    speechUS: 'magic ring',
    speechUK: 'magic ring',
    colorClass: 'bg-indigo-100 text-indigo-950 border-indigo-300 hover:bg-indigo-200'
  },
  {
    id: 'turn',
    name: 'Turn Work',
    abbrevUS: 'turn',
    abbrevUK: 'turn',
    fullNameUS: 'Turn Work',
    fullNameUK: 'Turn Work',
    symbol: '↻',
    category: 'structural',
    defaultKey: 't',
    stitchesConsumed: 0,
    stitchesYielded: 0,
    speechUS: 'turn work',
    speechUK: 'turn work',
    colorClass: 'bg-sky-100 text-sky-950 border-sky-300 hover:bg-sky-200'
  },
  {
    id: 'fo',
    name: 'Fasten Off',
    abbrevUS: 'FO',
    abbrevUK: 'FO',
    fullNameUS: 'Fasten Off',
    fullNameUK: 'Fasten Off',
    symbol: '✂',
    category: 'structural',
    defaultKey: 'f',
    stitchesConsumed: 0,
    stitchesYielded: 0,
    speechUS: 'fasten off',
    speechUK: 'fasten off',
    colorClass: 'bg-red-100 text-red-950 border-red-300 hover:bg-red-200'
  }
];

export const STITCH_MAP = new Map<string, StitchDefinition>(
  STITCH_DEFINITIONS.map((s) => [s.id, s])
);

export function getStitchDefinition(id: string): StitchDefinition {
  const stitch = STITCH_MAP.get(id);
  if (stitch) return stitch;

  if (id === 'same_st_group') {
    return {
      id,
      name: 'Same Stitch',
      abbrevUS: '(...)',
      abbrevUK: '(...)',
      fullNameUS: 'Work in Same Stitch',
      fullNameUK: 'Work in Same Stitch',
      symbol: '( )',
      category: 'modifier',
      defaultKey: '',
      stitchesConsumed: 1,
      stitchesYielded: 1,
      speechUS: 'in same stitch',
      speechUK: 'in same stitch',
      colorClass: 'bg-amber-100 text-amber-900 border-amber-300'
    };
  }

  if (id === 'repeat_block') {
    return {
      id,
      name: 'Repeat Sequence',
      abbrevUS: '[...]',
      abbrevUK: '[...]',
      fullNameUS: 'Repeat Sequence',
      fullNameUK: 'Repeat Sequence',
      symbol: '[ ]',
      category: 'structural',
      defaultKey: '',
      stitchesConsumed: 1,
      stitchesYielded: 1,
      speechUS: 'repeat',
      speechUK: 'repeat',
      colorClass: 'bg-stone-100 text-stone-900 border-stone-300'
    };
  }

  return {
    id,
    name: id,
    abbrevUS: id,
    abbrevUK: id,
    fullNameUS: id,
    fullNameUK: id,
    symbol: '•',
    category: 'basic',
    defaultKey: '',
    stitchesConsumed: 1,
    stitchesYielded: 1,
    speechUS: id,
    speechUK: id,
    colorClass: 'bg-stone-100 text-stone-900 border-stone-300'
  };
}
