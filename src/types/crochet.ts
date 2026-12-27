/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Terminology = 'US' | 'UK';

export type StitchCategory = 'basic' | 'shaping' | 'structural' | 'modifier';

export interface StitchDefinition {
  id: string;
  name: string;
  abbrevUS: string;
  abbrevUK: string;
  fullNameUS: string;
  fullNameUK: string;
  symbol: string; // CYC chart symbol or character representation
  symbolSvg?: string;
  category: StitchCategory;
  defaultKey: string; // e.g. '1', '2', 'q', 'w'
  // How many stitches does this consume from previous row, and how many does it yield
  stitchesConsumed: number;
  stitchesYielded: number;
  speechUS: string;
  speechUK: string;
  colorClass: string;
}

export interface RecordedStitch {
  id: string;
  stitchId: string;
  timestamp: number;
  modifier?: 'blo' | 'flo' | 'same_st' | null;
  sameStGroupId?: string;
}

export interface CompiledStep {
  id: string;
  stitchId: string;
  labelUS: string;
  labelUK: string;
  count: number;
  stitchesYielded: number;
  stitchesConsumed: number;
  speechUS: string;
  speechUK: string;
  isRepeatBlock?: boolean;
  repeatTimes?: number;
  repeatSteps?: CompiledStep[];
  modifier?: 'blo' | 'flo' | 'same_st' | null;
}

export interface CompiledRow {
  id: string;
  rowNumber: number;
  isRound: boolean;
  rawStitches: RecordedStitch[];
  steps: CompiledStep[];
  textUS: string;
  textUK: string;
  totalStitches: number;
  notes?: string;
}

export type FolderColor = 'amber' | 'orange' | 'emerald' | 'sky' | 'rose' | 'stone';

export interface Folder {
  id: string;
  ownerId?: string;
  name: string;
  parentId: string | null;
  color: FolderColor;
  createdAt: number;
  updatedAt: number;
}

export interface Pattern {
  id: string;
  ownerId?: string;
  folderId?: string | null;
  title: string;
  author?: string;
  hookSize: string;
  yarnWeight: string;
  isRoundMode: boolean; // Rounds (amigurumi/mandala) vs Rows (flat)
  terminology: Terminology;
  notes: string;
  rows: CompiledRow[];
  createdAt: number;
  updatedAt: number;
}

export interface KeypadBinding {
  stitchId: string;
  key: string;
  label: string;
}

export interface PlaybackState {
  patternId: string;
  currentRowIndex: number;
  currentStepIndex: number;
  currentSubStitchIndex: number; // for multi-stitch steps (e.g. 2nd stitch of 3 sc)
  isCompleted: boolean;
  granularity: 'group' | 'stitch'; // group level (3 sc at once) or stitch level (1 of 3, 2 of 3...)
  autoVoice: boolean;
  soundEnabled: boolean;
  voiceRate: number;
}
