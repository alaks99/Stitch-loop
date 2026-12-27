/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CompiledRow, CompiledStep, RecordedStitch, Terminology } from '../types/crochet';
import { getStitchDefinition } from './stitches';

// Helper to get number in spoken words
const NUMBER_WORDS: Record<number, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five',
  6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten',
  11: 'eleven', 12: 'twelve', 13: 'thirteen', 14: 'fourteen', 15: 'fifteen',
  16: 'sixteen', 18: 'eighteen', 20: 'twenty', 24: 'twenty-four', 30: 'thirty', 36: 'thirty-six'
};

function numberToWord(n: number): string {
  return NUMBER_WORDS[n] || n.toString();
}

/**
 * Helper: Compress a flat sequence of stitches (without same_st grouping) into run-length steps
 */
function compressFlatRunLength(stitches: RecordedStitch[], ignoreModifier = false): CompiledStep[] {
  if (stitches.length === 0) return [];

  const steps: CompiledStep[] = [];
  let currentStitch = stitches[0];
  let currentCount = 1;

  for (let i = 1; i < stitches.length; i++) {
    const stitch = stitches[i];
    const isSame = stitch.stitchId === currentStitch.stitchId &&
                   (ignoreModifier || stitch.modifier === currentStitch.modifier);

    if (isSame) {
      currentCount++;
    } else {
      steps.push(createCompiledStep(currentStitch, currentCount, ignoreModifier));
      currentStitch = stitch;
      currentCount = 1;
    }
  }

  steps.push(createCompiledStep(currentStitch, currentCount, ignoreModifier));
  return steps;
}

/**
 * Stage 1: Compress contiguous identical stitches into run-length steps,
 * and wrap contiguous same_st stitches in parentheses: e.g. (2 dc, ch 1, 2 dc)
 */
function compressRunLength(rawStitches: RecordedStitch[]): CompiledStep[] {
  if (rawStitches.length === 0) return [];

  const steps: CompiledStep[] = [];
  let i = 0;

  while (i < rawStitches.length) {
    const stitch = rawStitches[i];

    if (stitch.modifier === 'same_st') {
      const groupKey = stitch.sameStGroupId;
      const groupStitches: RecordedStitch[] = [stitch];
      i++;

      while (
        i < rawStitches.length &&
        rawStitches[i].modifier === 'same_st' &&
        rawStitches[i].sameStGroupId === groupKey
      ) {
        groupStitches.push(rawStitches[i]);
        i++;
      }

      const innerSteps = compressFlatRunLength(groupStitches, true);
      const innerLabelUS = innerSteps.map(s => s.labelUS).join(', ');
      const innerLabelUK = innerSteps.map(s => s.labelUK).join(', ');
      const innerSpeechUS = innerSteps.map(s => s.speechUS).join(', ');
      const innerSpeechUK = innerSteps.map(s => s.speechUK).join(', ');

      const stitchesYielded = innerSteps.reduce((sum, s) => sum + s.stitchesYielded, 0);
      const stitchesConsumed = innerSteps.some(s => s.stitchesConsumed > 0) ? 1 : 0;

      steps.push({
        id: `same-${groupStitches[0].id}-${groupStitches.length}`,
        stitchId: 'same_st_group',
        labelUS: `(${innerLabelUS}) in same st`,
        labelUK: `(${innerLabelUK}) in same st`,
        count: 1,
        stitchesYielded,
        stitchesConsumed,
        speechUS: `${innerSpeechUS}, in same stitch`,
        speechUK: `${innerSpeechUK}, in same stitch`,
        modifier: 'same_st'
      });
    } else {
      const normalRun: RecordedStitch[] = [stitch];
      i++;

      while (i < rawStitches.length && rawStitches[i].modifier !== 'same_st') {
        normalRun.push(rawStitches[i]);
        i++;
      }

      steps.push(...compressFlatRunLength(normalRun, false));
    }
  }

  return steps;
}

function createCompiledStep(
  stitch: RecordedStitch,
  count: number,
  ignoreModifier = false
): CompiledStep {
  const def = getStitchDefinition(stitch.stitchId);
  const effectiveModifier = ignoreModifier ? null : stitch.modifier;
  const modifierSuffix = effectiveModifier === 'blo' ? ' in BLO' :
                         effectiveModifier === 'flo' ? ' in FLO' : '';

  let labelUS = '';
  let labelUK = '';
  let speechUS = '';
  let speechUK = '';

  if (def.id === 'turn') {
    labelUS = 'turn';
    labelUK = 'turn';
    speechUS = 'turn';
    speechUK = 'turn';
  } else if (def.id === 'fo') {
    labelUS = 'fasten off';
    labelUK = 'fasten off';
    speechUS = 'fasten off';
    speechUK = 'fasten off';
  } else if (def.id === 'ch') {
    labelUS = count > 1 ? `ch ${count}` : 'ch 1';
    labelUK = count > 1 ? `ch ${count}` : 'ch 1';
    speechUS = `chain ${count}`;
    speechUK = `chain ${count}`;
  } else {
    // Normal stitch
    labelUS = count > 1 ? `${count} ${def.abbrevUS}${modifierSuffix}` : `${def.abbrevUS}${modifierSuffix}`;
    labelUK = count > 1 ? `${count} ${def.abbrevUK}${modifierSuffix}` : `${def.abbrevUK}${modifierSuffix}`;

    const countWord = count > 1 ? `${numberToWord(count)} ` : '';
    const pluralUS = count > 1 && !def.name.endsWith('s') ? `${def.speechUS}s` : def.speechUS;
    const pluralUK = count > 1 && !def.fullNameUK.endsWith('s') ? `${def.speechUK}s` : def.speechUK;

    speechUS = `${countWord}${pluralUS}${modifierSuffix ? ' ' + modifierSuffix.trim() : ''}`;
    speechUK = `${countWord}${pluralUK}${modifierSuffix ? ' ' + modifierSuffix.trim() : ''}`;
  }

  return {
    id: `step-${stitch.id}-${count}`,
    stitchId: def.id,
    labelUS,
    labelUK,
    count,
    stitchesYielded: def.stitchesYielded * count,
    stitchesConsumed: def.stitchesConsumed * count,
    speechUS,
    speechUK,
    modifier: effectiveModifier
  };
}

/**
 * Stage 2: Pattern motif repeating block compression
 * Detects patterns like [sc, inc] repeated 6 times -> [sc, inc] x 6
 */
function compressRepeatingPatterns(steps: CompiledStep[]): CompiledStep[] {
  if (steps.length < 4) return steps;

  // Try motif sizes from 2 up to half the length
  const maxMotifSize = Math.floor(steps.length / 2);

  for (let motifLen = 2; motifLen <= maxMotifSize; motifLen++) {
    for (let start = 0; start <= steps.length - (motifLen * 2); start++) {
      const candidateMotif = steps.slice(start, start + motifLen);
      let repeats = 1;

      while (start + (repeats + 1) * motifLen <= steps.length) {
        let matches = true;
        for (let k = 0; k < motifLen; k++) {
          const stepA = candidateMotif[k];
          const stepB = steps[start + repeats * motifLen + k];
          if (stepA.stitchId !== stepB.stitchId ||
              stepA.count !== stepB.count ||
              stepA.modifier !== stepB.modifier ||
              stepA.labelUS !== stepB.labelUS) {
            matches = false;
            break;
          }
        }
        if (matches) {
          repeats++;
        } else {
          break;
        }
      }

      if (repeats >= 2) {
        // We found a repeating motif!
        const blockUS = candidateMotif.map(s => s.labelUS).join(', ');
        const blockUK = candidateMotif.map(s => s.labelUK).join(', ');
        const speechBlockUS = candidateMotif.map(s => s.speechUS).join(', ');
        const speechBlockUK = candidateMotif.map(s => s.speechUK).join(', ');

        const yielded = candidateMotif.reduce((sum, s) => sum + s.stitchesYielded, 0) * repeats;
        const consumed = candidateMotif.reduce((sum, s) => sum + s.stitchesConsumed, 0) * repeats;

        const repeatBlockStep: CompiledStep = {
          id: `repeat-${start}-${motifLen}-${repeats}`,
          stitchId: 'repeat_block',
          labelUS: `[${blockUS}] x ${repeats}`,
          labelUK: `[${blockUK}] x ${repeats}`,
          count: repeats,
          stitchesYielded: yielded,
          stitchesConsumed: consumed,
          speechUS: `${speechBlockUS}, repeat ${numberToWord(repeats)} times`,
          speechUK: `${speechBlockUK}, repeat ${numberToWord(repeats)} times`,
          isRepeatBlock: true,
          repeatTimes: repeats,
          repeatSteps: candidateMotif
        };

        const before = steps.slice(0, start);
        const after = steps.slice(start + repeats * motifLen);
        const newSteps = [...before, repeatBlockStep, ...after];

        // Continue compressing remainder recursively
        return compressRepeatingPatterns(newSteps);
      }
    }
  }

  return steps;
}

/**
 * Calculates total row stitch count
 */
function calculateTotalStitches(steps: CompiledStep[]): number {
  let count = 0;
  for (const step of steps) {
    if (step.stitchId === 'turn' || step.stitchId === 'fo') {
      continue;
    }
    count += step.stitchesYielded;
  }
  return count;
}

/**
 * Compiles a raw recorded row into standardized crochet notation
 */
export function compileRow(
  rawStitches: RecordedStitch[],
  rowNumber: number,
  isRound: boolean,
  notes?: string
): CompiledRow {
  if (rawStitches.length === 0) {
    return {
      id: `row-${rowNumber}`,
      rowNumber,
      isRound,
      rawStitches: [],
      steps: [],
      textUS: `${isRound ? 'Rnd' : 'Row'} ${rowNumber}: Empty`,
      textUK: `${isRound ? 'Rnd' : 'Row'} ${rowNumber}: Empty`,
      totalStitches: 0,
      notes
    };
  }

  const runLengthSteps = compressRunLength(rawStitches);
  const compiledSteps = compressRepeatingPatterns(runLengthSteps);
  const totalStitches = calculateTotalStitches(compiledSteps);

  const prefix = isRound ? `Rnd ${rowNumber}` : `Row ${rowNumber}`;

  const bodyUS = compiledSteps.map(s => s.labelUS).join(', ');
  const bodyUK = compiledSteps.map(s => s.labelUK).join(', ');

  const countSuffix = totalStitches > 0 ? ` (${totalStitches} sts)` : '';

  const textUS = `${prefix}: ${bodyUS}${countSuffix}`;
  const textUK = `${prefix}: ${bodyUK}${countSuffix}`;

  return {
    id: `row-${rowNumber}-${Date.now()}`,
    rowNumber,
    isRound,
    rawStitches,
    steps: compiledSteps,
    textUS,
    textUK,
    totalStitches,
    notes
  };
}

/**
 * Generates plain text or markdown of full pattern
 */
export function generatePatternExport(
  title: string,
  rows: CompiledRow[],
  terminology: Terminology,
  hookSize?: string,
  yarnWeight?: string,
  notes?: string
): string {
  const lines: string[] = [];
  lines.push(`# ${title}`);
  if (hookSize || yarnWeight) {
    lines.push(`**Hook:** ${hookSize || 'Standard'} | **Yarn:** ${yarnWeight || 'Medium / Worsted'} | **Terms:** ${terminology}`);
  }
  if (notes) {
    lines.push(`*Notes: ${notes}*\n`);
  }
  lines.push('---');
  lines.push('### Instructions');

  for (const row of rows) {
    const text = terminology === 'US' ? row.textUS : row.textUK;
    lines.push(text);
  }

  return lines.join('\n\n');
}
