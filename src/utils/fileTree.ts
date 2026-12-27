/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Folder, FolderColor, Pattern, CompiledRow, RecordedStitch, CompiledStep } from '../types/crochet';

export const VALID_FOLDER_COLORS: FolderColor[] = [
  'amber',
  'orange',
  'emerald',
  'sky',
  'rose',
  'stone',
];

export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'item';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}-${Date.now()}-${rand}`.slice(0, 128);
}

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return SAFE_ID_REGEX.test(cleaned) ? cleaned : generateSafeId(fallbackPrefix);
}

export function sanitizeString(value: unknown, maxLength: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLength);
}

export function sanitizeFolderColor(color: unknown): FolderColor {
  if (typeof color === 'string' && VALID_FOLDER_COLORS.includes(color as FolderColor)) {
    return color as FolderColor;
  }
  return 'amber';
}

function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map(stripUndefined) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
      if (val !== undefined) {
        clean[key] = stripUndefined(val);
      }
    }
    return clean as T;
  }
  return obj;
}

export function sanitizeRows(rows: CompiledRow[]): CompiledRow[] {
  return (Array.isArray(rows) ? rows : []).slice(0, 300).map((row) =>
    stripUndefined({
      id: sanitizeId(String(row.id || ''), 'row'),
      rowNumber: Number.isFinite(row.rowNumber) ? row.rowNumber : 1,
      isRound: Boolean(row.isRound),
      rawStitches: (Array.isArray(row.rawStitches) ? row.rawStitches : []).map((st: RecordedStitch) =>
        stripUndefined({
          id: String(st.id || ''),
          stitchId: String(st.stitchId || 'sc'),
          timestamp: Number.isFinite(st.timestamp) ? st.timestamp : 0,
          modifier: st.modifier ?? null,
          ...(st.sameStGroupId ? { sameStGroupId: st.sameStGroupId } : {}),
        })
      ),
      steps: (Array.isArray(row.steps) ? row.steps : []).map((step: CompiledStep) => stripUndefined(step)),
      textUS: String(row.textUS || ''),
      textUK: String(row.textUK || ''),
      totalStitches: Number.isFinite(row.totalStitches) ? row.totalStitches : 0,
      ...(row.notes ? { notes: String(row.notes).slice(0, 500) } : {}),
    })
  );
}

/**
 * Returns breadcrumb trail from root down to the given folderId.
 * Guards against cycles in corrupt data.
 */
export function getFolderAncestors(folderId: string | null, folders: Folder[]): Folder[] {
  if (!folderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: Folder[] = [];
  const visited = new Set<string>();

  let current = byId.get(folderId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
}

/**
 * Returns all descendant folder IDs under folderId (excluding folderId itself).
 */
export function getDescendantFolderIds(folderId: string, folders: Folder[]): Set<string> {
  const descendants = new Set<string>();
  const queue: string[] = [folderId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    for (const folder of folders) {
      if (folder.parentId === currentId && !descendants.has(folder.id) && folder.id !== folderId) {
        descendants.add(folder.id);
        queue.push(folder.id);
      }
    }
  }

  return descendants;
}

/**
 * Validates whether sourceFolderId can be moved into targetParentId without creating a cycle
 * or being a no-op.
 */
export function canMoveFolder(
  sourceFolderId: string,
  targetParentId: string | null,
  folders: Folder[]
): boolean {
  if (targetParentId === sourceFolderId) return false;
  const source = folders.find((f) => f.id === sourceFolderId);
  if (!source) return false;
  if (source.parentId === targetParentId) return false;

  if (targetParentId !== null) {
    const targetExists = folders.some((f) => f.id === targetParentId);
    if (!targetExists) return false;
    const descendants = getDescendantFolderIds(sourceFolderId, folders);
    if (descendants.has(targetParentId)) return false;
  }

  return true;
}

/**
 * Returns the full list of folder IDs and pattern IDs contained in a folder subtree
 * (including the folder itself) for atomic deletion.
 */
export function buildFolderDeletePlan(
  folderId: string,
  folders: Folder[],
  patterns: Pattern[]
): { folderIds: string[]; patternIds: string[] } {
  const descendants = getDescendantFolderIds(folderId, folders);
  const allFolderIds = new Set<string>([folderId, ...descendants]);
  const patternIds = patterns
    .filter((p) => p.folderId && allFolderIds.has(p.folderId))
    .map((p) => p.id);

  return {
    folderIds: Array.from(allFolderIds),
    patternIds,
  };
}

export interface FolderCopyPlan {
  foldersToCreate: Array<{
    id: string;
    name: string;
    parentId: string | null;
    color: FolderColor;
  }>;
  patternsToCreate: Array<{
    id: string;
    folderId: string;
    sourcePattern: Pattern;
  }>;
}

/**
 * Builds an atomic recursive copy plan for copying a folder and all its nested subfolders & patterns
 * into targetParentId (or root if null).
 */
export function buildFolderCopyPlan(
  sourceFolderId: string,
  targetParentId: string | null,
  folders: Folder[],
  patterns: Pattern[],
  createId: (prefix: string) => string = generateSafeId
): FolderCopyPlan {
  const sourceFolder = folders.find((f) => f.id === sourceFolderId);
  if (!sourceFolder) {
    return { foldersToCreate: [], patternsToCreate: [] };
  }

  // Prevent copying into own descendant (which would be confusing/infinite if not careful,
  // though snapshot-based, disallowing copying into self/descendant matches standard OS file managers)
  if (targetParentId === sourceFolderId) {
    // Allow copying alongside in same parent, NOT inside itself
    throw new Error('Cannot copy a folder into itself.');
  }
  if (targetParentId !== null) {
    const descendants = getDescendantFolderIds(sourceFolderId, folders);
    if (descendants.has(targetParentId)) {
      throw new Error('Cannot copy a folder into one of its own subfolders.');
    }
  }

  const idMap = new Map<string, string>();
  const foldersToCreate: FolderCopyPlan['foldersToCreate'] = [];
  const patternsToCreate: FolderCopyPlan['patternsToCreate'] = [];

  const isSameParent = sourceFolder.parentId === targetParentId;
  const rootCopyName = isSameParent
    ? sanitizeString(`${sourceFolder.name} (Copy)`, 100, 'Folder Copy')
    : sanitizeString(sourceFolder.name, 100, 'Folder');

  const newRootId = createId('folder');
  idMap.set(sourceFolder.id, newRootId);
  foldersToCreate.push({
    id: newRootId,
    name: rootCopyName,
    parentId: targetParentId,
    color: sanitizeFolderColor(sourceFolder.color),
  });

  // Breadth-first traverse all descendant folders so parents are always ordered before children
  const queue: string[] = [sourceFolder.id];
  while (queue.length > 0) {
    const currentOldId = queue.shift()!;
    const currentNewId = idMap.get(currentOldId)!;

    // Copy patterns directly inside currentOldId
    const directPatterns = patterns.filter((p) => p.folderId === currentOldId);
    for (const pat of directPatterns) {
      patternsToCreate.push({
        id: createId('pattern'),
        folderId: currentNewId,
        sourcePattern: pat,
      });
    }

    // Copy child folders directly inside currentOldId
    const childFolders = folders.filter((f) => f.parentId === currentOldId);
    for (const child of childFolders) {
      if (idMap.has(child.id)) continue;
      const newChildId = createId('folder');
      idMap.set(child.id, newChildId);
      foldersToCreate.push({
        id: newChildId,
        name: sanitizeString(child.name, 100, 'Folder'),
        parentId: currentNewId,
        color: sanitizeFolderColor(child.color),
      });
      queue.push(child.id);
    }
  }

  return { foldersToCreate, patternsToCreate };
}

/**
 * Counts direct subfolders and total patterns (including nested) inside a folder.
 */
export function getFolderItemCounts(
  folderId: string,
  folders: Folder[],
  patterns: Pattern[]
): { directSubfolders: number; directPatterns: number; totalPatterns: number } {
  const directSubfolders = folders.filter((f) => f.parentId === folderId).length;
  const directPatterns = patterns.filter((p) => p.folderId === folderId).length;
  const descendants = getDescendantFolderIds(folderId, folders);
  const allIds = new Set([folderId, ...descendants]);
  const totalPatterns = patterns.filter((p) => p.folderId && allIds.has(p.folderId)).length;

  return { directSubfolders, directPatterns, totalPatterns };
}
