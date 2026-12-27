/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Pattern, Folder, KeypadBinding, Terminology } from '../types/crochet';
import { STARTER_PATTERNS } from '../data/starterPatterns';
import { STITCH_DEFINITIONS } from './stitches';
import { compileRow } from './compiler';

const STORAGE_KEYS = {
  PATTERNS: 'stitchloop_patterns_v1',
  FOLDERS: 'stitchloop_folders_v1',
  ACTIVE_PATTERN_ID: 'stitchloop_active_pattern_id_v1',
  KEYPAD_BINDINGS: 'stitchloop_keypad_bindings_v1',
  PREFERENCES: 'stitchloop_prefs_v1'
};

export interface AppPreferences {
  terminology: Terminology;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  voiceRate: number; // 0.7 - 1.5
  granularity: 'group' | 'stitch';
  footPedalKey: string; // default 'Space'
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  terminology: 'US',
  soundEnabled: true,
  voiceEnabled: true,
  voiceRate: 1.0,
  granularity: 'group',
  footPedalKey: 'Space'
};

export const DEFAULT_KEYPAD_BINDINGS: KeypadBinding[] = STITCH_DEFINITIONS.map(s => ({
  stitchId: s.id,
  key: s.defaultKey,
  label: s.abbrevUS
}));

export function loadPatterns(): Pattern[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PATTERNS);
    if (!raw) {
      // Initialize with starters
      savePatterns(STARTER_PATTERNS);
      return STARTER_PATTERNS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return STARTER_PATTERNS;
    }
    return parsed.map((pat: Pattern) => ({
      ...pat,
      rows: Array.isArray(pat.rows)
        ? pat.rows.map((row) =>
            row.rawStitches?.some((s) => s.modifier === 'same_st')
              ? { ...compileRow(row.rawStitches, row.rowNumber, row.isRound, row.notes), id: row.id }
              : row
          )
        : []
    }));
  } catch {
    return STARTER_PATTERNS;
  }
}

export function savePatterns(patterns: Pattern[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PATTERNS, JSON.stringify(patterns));
  } catch {
    // Storage quota or restriction
  }
}

export function loadFolders(): Folder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FOLDERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (f): f is Folder =>
        Boolean(f && typeof f.id === 'string' && typeof f.name === 'string')
    );
  } catch {
    return [];
  }
}

export function saveFolders(folders: Folder[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FOLDERS, JSON.stringify(folders));
  } catch {
    // Storage quota or restriction
  }
}

export function loadActivePatternId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_PATTERN_ID) || STARTER_PATTERNS[0].id;
  } catch {
    return STARTER_PATTERNS[0].id;
  }
}

export function saveActivePatternId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PATTERN_ID, id);
  } catch {
    // ignore
  }
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PREFERENCES);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadKeypadBindings(): KeypadBinding[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KEYPAD_BINDINGS);
    if (!raw) return DEFAULT_KEYPAD_BINDINGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_KEYPAD_BINDINGS;
    return parsed;
  } catch {
    return DEFAULT_KEYPAD_BINDINGS;
  }
}

export function saveKeypadBindings(bindings: KeypadBinding[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.KEYPAD_BINDINGS, JSON.stringify(bindings));
  } catch {
    // ignore
  }
}
