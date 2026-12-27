import { describe, it, expect } from 'vitest';
import {
  buildFolderCopyPlan,
  buildFolderDeletePlan,
  canMoveFolder,
  generateSafeId,
  getDescendantFolderIds,
  getFolderAncestors,
  getFolderItemCounts,
  SAFE_ID_REGEX,
  sanitizeFolderColor,
  sanitizeId,
  sanitizeRows,
  sanitizeString,
} from '../fileTree';
import { Folder, Pattern } from '../../types/crochet';

const sampleFolders: Folder[] = [
  { id: 'f-root-a', name: 'Wearables', parentId: null, color: 'amber', createdAt: 1, updatedAt: 1 },
  { id: 'f-sub-a1', name: 'Hats', parentId: 'f-root-a', color: 'orange', createdAt: 2, updatedAt: 2 },
  { id: 'f-sub-a2', name: 'Beanies', parentId: 'f-sub-a1', color: 'sky', createdAt: 3, updatedAt: 3 },
  { id: 'f-root-b', name: 'Gifts', parentId: null, color: 'emerald', createdAt: 4, updatedAt: 4 },
];

const makePattern = (id: string, title: string, folderId: string | null): Pattern => ({
  id,
  folderId,
  title,
  hookSize: '4.0 mm',
  yarnWeight: 'Worsted',
  isRoundMode: false,
  terminology: 'US',
  notes: '',
  rows: [],
  createdAt: 10,
  updatedAt: 10,
});

const samplePatterns: Pattern[] = [
  makePattern('p-1', 'Ribbed Scarf', 'f-root-a'),
  makePattern('p-2', 'Slouchy Beanie', 'f-sub-a2'),
  makePattern('p-3', 'Coaster', null),
];

describe('fileTree utilities', () => {
  it('generates and sanitizes Firestore-safe document IDs', () => {
    const id = generateSafeId('folder');
    expect(SAFE_ID_REGEX.test(id)).toBe(true);

    expect(sanitizeId('../evil/path')).toBe('---evil-path');
    expect(SAFE_ID_REGEX.test(sanitizeId('a/b/c?d=1'))).toBe(true);
    expect(SAFE_ID_REGEX.test(sanitizeId('', 'pat'))).toBe(true);
  });

  it('sanitizes strings, colors, and rows (stripping undefined and capping bounds)', () => {
    expect(sanitizeString('  Hello  ', 4)).toBe('Hell');
    expect(sanitizeFolderColor('emerald')).toBe('emerald');
    expect(sanitizeFolderColor('neon-pink')).toBe('amber');

    const cleaned = sanitizeRows([
      {
        id: 'row/1',
        rowNumber: 1,
        isRound: false,
        rawStitches: [
          {
            id: 'st-1',
            stitchId: 'sc',
            timestamp: 100,
            modifier: undefined,
            sameStGroupId: undefined,
          },
        ],
        steps: [],
        textUS: 'Row 1: sc (1 st)',
        textUK: 'Row 1: dc (1 st)',
        totalStitches: 1,
        notes: undefined,
      },
    ]);

    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].rawStitches[0].modifier).toBeNull();
    expect('sameStGroupId' in cleaned[0].rawStitches[0]).toBe(false);
    expect('notes' in cleaned[0]).toBe(false);
  });

  it('computes breadcrumb ancestors from root to nested folder and breaks cycles safely', () => {
    const chain = getFolderAncestors('f-sub-a2', sampleFolders);
    expect(chain.map((f) => f.id)).toEqual(['f-root-a', 'f-sub-a1', 'f-sub-a2']);
    expect(getFolderAncestors(null, sampleFolders)).toEqual([]);

    const cyclic: Folder[] = [
      { id: 'c1', name: 'C1', parentId: 'c2', color: 'amber', createdAt: 1, updatedAt: 1 },
      { id: 'c2', name: 'C2', parentId: 'c1', color: 'amber', createdAt: 1, updatedAt: 1 },
    ];
    expect(getFolderAncestors('c1', cyclic).map((f) => f.id)).toEqual(['c2', 'c1']);
  });

  it('finds all descendant folder IDs', () => {
    const desc = getDescendantFolderIds('f-root-a', sampleFolders);
    expect(Array.from(desc).sort()).toEqual(['f-sub-a1', 'f-sub-a2']);
    expect(getDescendantFolderIds('f-root-b', sampleFolders).size).toBe(0);
  });

  it('prevents invalid folder moves (self, descendants, same parent, nonexistent) and allows valid moves', () => {
    expect(canMoveFolder('f-root-a', 'f-root-a', sampleFolders)).toBe(false);
    expect(canMoveFolder('f-root-a', 'f-sub-a1', sampleFolders)).toBe(false);
    expect(canMoveFolder('f-root-a', 'f-sub-a2', sampleFolders)).toBe(false);
    expect(canMoveFolder('f-root-a', null, sampleFolders)).toBe(false); // already at root
    expect(canMoveFolder('f-root-a', 'does-not-exist', sampleFolders)).toBe(false);

    expect(canMoveFolder('f-root-a', 'f-root-b', sampleFolders)).toBe(true);
    expect(canMoveFolder('f-sub-a2', null, sampleFolders)).toBe(true);
    expect(canMoveFolder('f-sub-a2', 'f-root-b', sampleFolders)).toBe(true);
  });

  it('builds an atomic recursive folder copy plan preserving hierarchy and nested patterns', () => {
    let seq = 0;
    const deterministicId = (prefix: string) => `${prefix}-new-${++seq}`;

    // Copy Wearables into Gifts
    const plan = buildFolderCopyPlan(
      'f-root-a',
      'f-root-b',
      sampleFolders,
      samplePatterns,
      deterministicId
    );

    expect(plan.foldersToCreate).toHaveLength(3);
    expect(plan.foldersToCreate[0]).toMatchObject({
      id: 'folder-new-1',
      name: 'Wearables',
      parentId: 'f-root-b',
    });
    expect(plan.foldersToCreate[1]).toMatchObject({
      name: 'Hats',
      parentId: 'folder-new-1',
    });
    const newHatsId = plan.foldersToCreate[1].id;
    expect(plan.foldersToCreate[2]).toMatchObject({
      name: 'Beanies',
      parentId: newHatsId,
    });
    const newBeaniesId = plan.foldersToCreate[2].id;

    expect(plan.patternsToCreate).toHaveLength(2);
    expect(plan.patternsToCreate[0]).toMatchObject({
      folderId: 'folder-new-1',
      sourcePattern: samplePatterns[0],
    });
    expect(plan.patternsToCreate[1]).toMatchObject({
      folderId: newBeaniesId,
      sourcePattern: samplePatterns[1],
    });

    // Copying into the same parent appends "(Copy)"
    const sameParentPlan = buildFolderCopyPlan(
      'f-root-b',
      null,
      sampleFolders,
      samplePatterns,
      deterministicId
    );
    expect(sameParentPlan.foldersToCreate[0].name).toBe('Gifts (Copy)');

    // Rejects copying into self or own descendant
    expect(() => buildFolderCopyPlan('f-root-a', 'f-root-a', sampleFolders, samplePatterns)).toThrow();
    expect(() => buildFolderCopyPlan('f-root-a', 'f-sub-a2', sampleFolders, samplePatterns)).toThrow();
  });

  it('builds a recursive folder delete plan and calculates folder item counts', () => {
    const deletePlan = buildFolderDeletePlan('f-root-a', sampleFolders, samplePatterns);
    expect(deletePlan.folderIds.sort()).toEqual(['f-root-a', 'f-sub-a1', 'f-sub-a2']);
    expect(deletePlan.patternIds.sort()).toEqual(['p-1', 'p-2']);

    const counts = getFolderItemCounts('f-root-a', sampleFolders, samplePatterns);
    expect(counts).toEqual({
      directSubfolders: 1,
      directPatterns: 1,
      totalPatterns: 2,
    });
  });
});
