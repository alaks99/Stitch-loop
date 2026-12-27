/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, db, googleProvider } from './config';
import { handleFirestoreError, OperationType } from './errors';
import { Folder, FolderColor, Pattern, Terminology } from '../types/crochet';
import { compileRow } from '../utils/compiler';
import {
  buildFolderCopyPlan,
  buildFolderDeletePlan,
  canMoveFolder,
  generateSafeId,
  sanitizeFolderColor,
  sanitizeId,
  sanitizeRows,
  sanitizeString,
} from '../utils/fileTree';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return Date.now();
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/**
 * Ensures the signed-in user's private profile document exists at /users/{uid}.
 */
export async function ensureUserProfile(
  user: User,
  preferredTerminology: Terminology = 'US'
): Promise<{ activePatternId: string; terminology: Terminology }> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = sanitizeString(user.displayName || 'Crocheter', 120, 'Crocheter');
    const email = sanitizeString(user.email || '', 254, '');
    const photoURL = sanitizeString(user.photoURL || '', 500, '');

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        activePatternId: '',
        terminology: preferredTerminology,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { activePatternId: '', terminology: preferredTerminology };
    }

    const data = snap.data();
    const needsMetaSync =
      data.displayName !== displayName ||
      data.email !== email ||
      data.photoURL !== photoURL;

    if (needsMetaSync) {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      activePatternId: typeof data.activePatternId === 'string' ? data.activePatternId : '',
      terminology: data.terminology === 'UK' ? 'UK' : 'US',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserActivePattern(uid: string, activePatternId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activePatternId: activePatternId ? sanitizeId(activePatternId, 'pattern') : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserFolders(
  uid: string,
  onData: (folders: Folder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/folders`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const folders: Folder[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          name: String(d.name || 'Untitled Folder'),
          parentId: typeof d.parentId === 'string' && d.parentId.length > 0 ? d.parentId : null,
          color: sanitizeFolderColor(d.color),
          createdAt: toMillis(d.createdAt),
          updatedAt: toMillis(d.updatedAt),
        };
      });
      folders.sort((a, b) => a.name.localeCompare(b.name));
      onData(folders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export function subscribeUserPatterns(
  uid: string,
  onData: (patterns: Pattern[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/patterns`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const patterns: Pattern[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawRows = Array.isArray(d.rows) ? d.rows : [];
        const rows = rawRows.map((row) =>
          row.rawStitches?.some((s: { modifier?: string }) => s.modifier === 'same_st')
            ? { ...compileRow(row.rawStitches, row.rowNumber, Boolean(row.isRound), row.notes), id: row.id }
            : row
        );
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          folderId: typeof d.folderId === 'string' && d.folderId.length > 0 ? d.folderId : null,
          title: String(d.title || 'Untitled Pattern'),
          author: typeof d.author === 'string' ? d.author : '',
          hookSize: typeof d.hookSize === 'string' ? d.hookSize : '',
          yarnWeight: typeof d.yarnWeight === 'string' ? d.yarnWeight : '',
          isRoundMode: Boolean(d.isRoundMode),
          terminology: d.terminology === 'UK' ? 'UK' : 'US',
          notes: typeof d.notes === 'string' ? d.notes : '',
          rows,
          createdAt: toMillis(d.createdAt),
          updatedAt: toMillis(d.updatedAt),
        };
      });
      patterns.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(patterns);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

// --- Folder CRUD, Move & Recursive Copy ---

export async function createCloudFolder(
  uid: string,
  input: { name: string; parentId: string | null; color?: FolderColor }
): Promise<string> {
  const folderId = generateSafeId('folder');
  const path = `users/${uid}/folders/${folderId}`;
  const cleanName = sanitizeString(input.name, 100, 'New Folder') || 'New Folder';

  try {
    await setDoc(doc(db, 'users', uid, 'folders', folderId), {
      id: folderId,
      ownerId: uid,
      name: cleanName,
      parentId: input.parentId ? sanitizeId(input.parentId, 'folder') : null,
      color: sanitizeFolderColor(input.color),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return folderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameCloudFolder(
  uid: string,
  folderId: string,
  name: string,
  color: FolderColor
): Promise<void> {
  const path = `users/${uid}/folders/${folderId}`;
  const cleanName = sanitizeString(name, 100, 'Folder') || 'Folder';

  try {
    await updateDoc(doc(db, 'users', uid, 'folders', folderId), {
      name: cleanName,
      color: sanitizeFolderColor(color),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveCloudFolder(
  uid: string,
  folderId: string,
  targetParentId: string | null,
  allFolders: Folder[]
): Promise<void> {
  if (!canMoveFolder(folderId, targetParentId, allFolders)) {
    throw new Error('Cannot move a folder into itself or one of its own subfolders.');
  }

  const path = `users/${uid}/folders/${folderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'folders', folderId), {
      parentId: targetParentId ? sanitizeId(targetParentId, 'folder') : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function copyCloudFolder(
  uid: string,
  sourceFolderId: string,
  targetParentId: string | null,
  allFolders: Folder[],
  allPatterns: Pattern[]
): Promise<string> {
  const plan = buildFolderCopyPlan(sourceFolderId, targetParentId, allFolders, allPatterns);
  if (plan.foldersToCreate.length === 0) {
    throw new Error('Source folder not found.');
  }

  const totalOps = plan.foldersToCreate.length + plan.patternsToCreate.length;
  if (totalOps > 450) {
    throw new Error('Folder is too large to copy in a single operation (max 450 items).');
  }

  const path = `users/${uid}/folders`;
  try {
    const batch = writeBatch(db);

    for (const f of plan.foldersToCreate) {
      batch.set(doc(db, 'users', uid, 'folders', f.id), {
        id: f.id,
        ownerId: uid,
        name: f.name,
        parentId: f.parentId,
        color: f.color,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const p of plan.patternsToCreate) {
      const src = p.sourcePattern;
      batch.set(doc(db, 'users', uid, 'patterns', p.id), {
        id: p.id,
        ownerId: uid,
        folderId: p.folderId,
        title: sanitizeString(src.title, 120, 'Untitled Pattern') || 'Untitled Pattern',
        author: sanitizeString(src.author || '', 120, ''),
        hookSize: sanitizeString(src.hookSize || '', 60, ''),
        yarnWeight: sanitizeString(src.yarnWeight || '', 60, ''),
        isRoundMode: Boolean(src.isRoundMode),
        terminology: src.terminology === 'UK' ? 'UK' : 'US',
        notes: sanitizeString(src.notes || '', 2000, ''),
        rows: sanitizeRows(src.rows),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return plan.foldersToCreate[0].id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudFolder(
  uid: string,
  folderId: string,
  allFolders: Folder[],
  allPatterns: Pattern[]
): Promise<{ deletedFolderIds: string[]; deletedPatternIds: string[] }> {
  const plan = buildFolderDeletePlan(folderId, allFolders, allPatterns);
  const path = `users/${uid}/folders/${folderId}`;

  try {
    const batch = writeBatch(db);
    for (const pid of plan.patternIds) {
      batch.delete(doc(db, 'users', uid, 'patterns', pid));
    }
    for (const fid of plan.folderIds) {
      batch.delete(doc(db, 'users', uid, 'folders', fid));
    }
    await batch.commit();
    return {
      deletedFolderIds: plan.folderIds,
      deletedPatternIds: plan.patternIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Pattern File CRUD, Move & Copy ---

export async function createCloudPattern(
  uid: string,
  pattern: Omit<Pattern, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const patternId = pattern.id ? sanitizeId(pattern.id, 'pattern') : generateSafeId('pattern');
  const path = `users/${uid}/patterns/${patternId}`;

  try {
    await setDoc(doc(db, 'users', uid, 'patterns', patternId), {
      id: patternId,
      ownerId: uid,
      folderId: pattern.folderId ? sanitizeId(pattern.folderId, 'folder') : null,
      title: sanitizeString(pattern.title, 120, 'Untitled Pattern') || 'Untitled Pattern',
      author: sanitizeString(pattern.author || '', 120, ''),
      hookSize: sanitizeString(pattern.hookSize || '', 60, ''),
      yarnWeight: sanitizeString(pattern.yarnWeight || '', 60, ''),
      isRoundMode: Boolean(pattern.isRoundMode),
      terminology: pattern.terminology === 'UK' ? 'UK' : 'US',
      notes: sanitizeString(pattern.notes || '', 2000, ''),
      rows: sanitizeRows(pattern.rows),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return patternId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPattern(uid: string, pattern: Pattern): Promise<void> {
  const path = `users/${uid}/patterns/${pattern.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'patterns', pattern.id), {
      title: sanitizeString(pattern.title, 120, 'Untitled Pattern') || 'Untitled Pattern',
      author: sanitizeString(pattern.author || '', 120, ''),
      hookSize: sanitizeString(pattern.hookSize || '', 60, ''),
      yarnWeight: sanitizeString(pattern.yarnWeight || '', 60, ''),
      isRoundMode: Boolean(pattern.isRoundMode),
      terminology: pattern.terminology === 'UK' ? 'UK' : 'US',
      notes: sanitizeString(pattern.notes || '', 2000, ''),
      rows: sanitizeRows(pattern.rows),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveCloudPattern(
  uid: string,
  patternId: string,
  targetFolderId: string | null
): Promise<void> {
  const path = `users/${uid}/patterns/${patternId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'patterns', patternId), {
      folderId: targetFolderId ? sanitizeId(targetFolderId, 'folder') : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function copyCloudPattern(
  uid: string,
  sourcePattern: Pattern,
  targetFolderId: string | null
): Promise<string> {
  const isSameFolder = (sourcePattern.folderId ?? null) === targetFolderId;
  const copyTitle = isSameFolder
    ? sanitizeString(`${sourcePattern.title} (Copy)`, 120, 'Pattern Copy')
    : sanitizeString(sourcePattern.title, 120, 'Untitled Pattern');

  return createCloudPattern(uid, {
    title: copyTitle,
    author: sourcePattern.author || '',
    hookSize: sourcePattern.hookSize || '',
    yarnWeight: sourcePattern.yarnWeight || '',
    isRoundMode: sourcePattern.isRoundMode,
    terminology: sourcePattern.terminology,
    notes: sourcePattern.notes || '',
    rows: sourcePattern.rows,
    folderId: targetFolderId,
  });
}

export async function deleteCloudPattern(uid: string, patternId: string): Promise<void> {
  const path = `users/${uid}/patterns/${patternId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'patterns', patternId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit user-triggered upload of local browser patterns into their Google account cloud.
 */
export async function uploadLocalPatternsToCloud(
  uid: string,
  localPatterns: Pattern[],
  targetFolderId: string | null = null
): Promise<string[]> {
  const items = localPatterns.slice(0, 50);
  if (items.length === 0) return [];

  const path = `users/${uid}/patterns`;
  try {
    const batch = writeBatch(db);
    const createdIds: string[] = [];

    for (const pat of items) {
      const id = generateSafeId('pattern');
      createdIds.push(id);
      batch.set(doc(db, 'users', uid, 'patterns', id), {
        id,
        ownerId: uid,
        folderId: targetFolderId ? sanitizeId(targetFolderId, 'folder') : null,
        title: sanitizeString(pat.title, 120, 'Untitled Pattern') || 'Untitled Pattern',
        author: sanitizeString(pat.author || '', 120, ''),
        hookSize: sanitizeString(pat.hookSize || '', 60, ''),
        yarnWeight: sanitizeString(pat.yarnWeight || '', 60, ''),
        isRoundMode: Boolean(pat.isRoundMode),
        terminology: pat.terminology === 'UK' ? 'UK' : 'US',
        notes: sanitizeString(pat.notes || '', 2000, ''),
        rows: sanitizeRows(pat.rows),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return createdIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
