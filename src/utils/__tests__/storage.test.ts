import {describe, it, expect, beforeEach} from 'vitest';
import {
  loadPatterns,
  savePatterns,
  loadFolders,
  saveFolders,
  loadActivePatternId,
  saveActivePatternId,
  loadPreferences,
  savePreferences,
  loadKeypadBindings,
  saveKeypadBindings,
  DEFAULT_PREFERENCES,
  DEFAULT_KEYPAD_BINDINGS,
} from '../storage';
import {STARTER_PATTERNS} from '../../data/starterPatterns';
import {Folder, Pattern} from '../../types/crochet';

describe('storage utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds starter patterns when localStorage is empty', () => {
    const patterns = loadPatterns();
    expect(patterns.length).toBe(STARTER_PATTERNS.length);
    expect(patterns[0].id).toBe(STARTER_PATTERNS[0].id);
  });

  it('recovers gracefully from malformed JSON in localStorage', () => {
    localStorage.setItem('stitchloop_patterns_v1', '{not-valid-json');
    expect(loadPatterns()).toEqual(STARTER_PATTERNS);

    localStorage.setItem('stitchloop_folders_v1', '{broken-folders');
    expect(loadFolders()).toEqual([]);

    localStorage.setItem('stitchloop_prefs_v1', '{broken');
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);

    localStorage.setItem('stitchloop_keypad_bindings_v1', 'not-array');
    expect(loadKeypadBindings()).toEqual(DEFAULT_KEYPAD_BINDINGS);
  });

  it('recompiles saved legacy same_st rows into parenthesized notation on load', () => {
    const legacyPattern: Pattern = {
      id: 'legacy-1',
      title: 'Legacy Shell',
      hookSize: '4.0 mm',
      yarnWeight: 'Worsted',
      isRoundMode: false,
      terminology: 'US',
      notes: '',
      createdAt: 1,
      updatedAt: 1,
      rows: [
        {
          id: 'row-legacy-1',
          rowNumber: 1,
          isRound: false,
          rawStitches: [
            {id: 's1', stitchId: 'dc', timestamp: 1, modifier: 'same_st'},
            {id: 's2', stitchId: 'dc', timestamp: 2, modifier: 'same_st'},
            {id: 's3', stitchId: 'ch', timestamp: 3, modifier: 'same_st'},
            {id: 's4', stitchId: 'dc', timestamp: 4, modifier: 'same_st'},
          ],
          steps: [],
          textUS: 'Row 1: 2 dc in same st, ch 1, dc in same st (4 sts)',
          textUK: 'Row 1: 2 tr in same st, ch 1, tr in same st (4 sts)',
          totalStitches: 4,
        },
      ],
    };

    savePatterns([legacyPattern]);
    const loaded = loadPatterns();

    expect(loaded[0].rows[0].id).toBe('row-legacy-1');
    expect(loaded[0].rows[0].textUS).toBe('Row 1: (2 dc, ch 1, dc) in same st (4 sts)');
    expect(loaded[0].rows[0].textUK).toBe('Row 1: (2 tr, ch 1, tr) in same st (4 sts)');
  });

  it('persists folders, active pattern ID, preferences, and keypad bindings', () => {
    const sampleFolders: Folder[] = [
      {id: 'folder-1', name: 'Amigurumi', parentId: null, color: 'emerald', createdAt: 1, updatedAt: 1},
      {id: 'folder-2', name: 'Animals', parentId: 'folder-1', color: 'amber', createdAt: 2, updatedAt: 2},
    ];
    saveFolders(sampleFolders);
    expect(loadFolders()).toEqual(sampleFolders);

    saveActivePatternId('custom-id-42');
    expect(loadActivePatternId()).toBe('custom-id-42');

    savePreferences({...DEFAULT_PREFERENCES, terminology: 'UK', granularity: 'stitch', voiceRate: 1.2});
    expect(loadPreferences()).toMatchObject({
      terminology: 'UK',
      granularity: 'stitch',
      voiceRate: 1.2,
    });

    const updatedBindings = [{stitchId: 'sc', key: 'q', label: 'sc'}];
    saveKeypadBindings(updatedBindings);
    expect(loadKeypadBindings()).toEqual(updatedBindings);
  });
});
