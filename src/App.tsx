/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Header, AppTab } from './components/Header';
import { RecordMode } from './components/RecordMode';
import { PlaybackMode } from './components/PlaybackMode';
import { PatternNotationView } from './components/PatternNotationView';
import { MacroPadGuide } from './components/MacroPadGuide';
import { FileManager, CloudUserInfo } from './components/FileManager';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Folder, FolderColor, Pattern } from './types/crochet';
import {
  loadPatterns,
  savePatterns,
  loadFolders,
  saveFolders,
  loadActivePatternId,
  saveActivePatternId,
  loadPreferences,
  savePreferences,
  AppPreferences,
  loadKeypadBindings,
  saveKeypadBindings,
} from './utils/storage';
import { STARTER_PATTERNS } from './data/starterPatterns';
import { STITCH_DEFINITIONS } from './utils/stitches';
import {
  buildFolderCopyPlan,
  buildFolderDeletePlan,
  canMoveFolder,
  generateSafeId,
  sanitizeFolderColor,
  sanitizeString,
} from './utils/fileTree';
import { auth } from './firebase/config';
import {
  signInWithGoogle,
  signOutUser,
  ensureUserProfile,
  updateUserActivePattern,
  subscribeUserFolders,
  subscribeUserPatterns,
  createCloudFolder,
  renameCloudFolder,
  moveCloudFolder,
  copyCloudFolder,
  deleteCloudFolder,
  createCloudPattern,
  updateCloudPattern,
  moveCloudPattern,
  copyCloudPattern,
  deleteCloudPattern,
  uploadLocalPatternsToCloud,
} from './firebase/cloudStorage';

const CLOUD_DRAFT_ID = '__cloud_draft__';

export default function App() {
  // Local browser data (used when signed out, and available to upload after Google Sign-In)
  const [localFolders, setLocalFolders] = useState<Folder[]>(() => loadFolders());
  const [localPatterns, setLocalPatterns] = useState<Pattern[]>(() => loadPatterns());

  // Firebase Auth + Cloud Firestore data (strictly scoped to signed-in user)
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<CloudUserInfo | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudFolders, setCloudFolders] = useState<Folder[]>([]);
  const [cloudPatterns, setCloudPatterns] = useState<Pattern[]>([]);

  const [activePatternId, setActivePatternId] = useState<string>(() => loadActivePatternId());
  const [activeTab, setActiveTab] = useState<AppTab>('record');
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [keyBindingsList, setKeyBindingsList] = useState(() => loadKeypadBindings());

  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const creatingDraftRef = useRef(false);

  // Convert key bindings list into a quick map: stitchId -> key
  const keyBindingsMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of keyBindingsList) {
      map[b.stitchId] = b.key;
    }
    return map;
  }, [keyBindingsList]);

  // Persist local preferences, keypad bindings, and signed-out local library
  useEffect(() => {
    savePatterns(localPatterns);
  }, [localPatterns]);

  useEffect(() => {
    saveFolders(localFolders);
  }, [localFolders]);

  useEffect(() => {
    if (activePatternId && activePatternId !== CLOUD_DRAFT_ID) {
      saveActivePatternId(activePatternId);
    }
  }, [activePatternId]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveKeypadBindings(keyBindingsList);
  }, [keyBindingsList]);

  // Subscribe to Firebase Auth & owner-scoped Cloud Firestore listeners
  useEffect(() => {
    let unsubFolders: (() => void) | null = null;
    let unsubPatterns: (() => void) | null = null;
    let cancelled = false;

    const cleanupSubscriptions = () => {
      unsubFolders?.();
      unsubFolders = null;
      unsubPatterns?.();
      unsubPatterns = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupSubscriptions();

      if (!firebaseUser) {
        setUser(null);
        setCloudFolders([]);
        setCloudPatterns([]);
        setCloudLoading(false);
        setCloudError(null);
        setAuthReady(true);
        return;
      }

      setUser({
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName,
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL,
      });
      setCloudLoading(true);
      setCloudError(null);
      setAuthReady(true);

      try {
        const profile = await ensureUserProfile(
          firebaseUser,
          preferencesRef.current.terminology
        );
        if (cancelled) return;
        if (profile.activePatternId) {
          setActivePatternId(profile.activePatternId);
        }
      } catch (err) {
        if (!cancelled) {
          setCloudError(
            err instanceof Error ? err.message : 'Unable to sync your cloud profile.'
          );
        }
      }

      if (cancelled) return;

      let loadedFolders = false;
      let loadedPatterns = false;
      const finishIfReady = () => {
        if (loadedFolders && loadedPatterns) {
          setCloudLoading(false);
        }
      };

      unsubFolders = subscribeUserFolders(
        firebaseUser.uid,
        (nextFolders) => {
          setCloudFolders(nextFolders);
          loadedFolders = true;
          finishIfReady();
        },
        (err) => {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      );

      unsubPatterns = subscribeUserPatterns(
        firebaseUser.uid,
        (nextPatterns) => {
          setCloudPatterns(nextPatterns);
          loadedPatterns = true;
          finishIfReady();
        },
        (err) => {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      );
    });

    return () => {
      cancelled = true;
      cleanupSubscriptions();
      unsubAuth();
    };
  }, []);

  // Active workspace dataset: strictly private cloud when signed in, local when signed out
  const folders = user ? cloudFolders : localFolders;
  const patterns = user ? cloudPatterns : localPatterns;

  const activePattern: Pattern = useMemo(() => {
    const found = patterns.find((p) => p.id === activePatternId);
    if (found) return found;
    if (patterns.length > 0) return patterns[0];
    if (user) {
      return {
        id: CLOUD_DRAFT_ID,
        ownerId: user.uid,
        folderId: null,
        title: 'New Cloud Pattern',
        author: user.displayName || '',
        hookSize: '4.0 mm (G-6)',
        yarnWeight: 'Worsted (#4)',
        isRoundMode: false,
        terminology: preferences.terminology,
        notes: '',
        rows: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    }
    return STARTER_PATTERNS[0];
  }, [patterns, activePatternId, user, preferences.terminology]);

  // --- Auth Actions ---

  const handleSignIn = async () => {
    setCloudError(null);
    await signInWithGoogle();
  };

  const handleSignOut = async () => {
    setCloudError(null);
    await signOutUser();
  };

  // --- Pattern Editing ---

  const handleUpdateActivePattern = (updated: Pattern) => {
    if (user) {
      if (updated.id === CLOUD_DRAFT_ID) {
        if (creatingDraftRef.current) return;
        creatingDraftRef.current = true;
        createCloudPattern(user.uid, {
          title: updated.title,
          author: updated.author || user.displayName || '',
          hookSize: updated.hookSize || '',
          yarnWeight: updated.yarnWeight || '',
          isRoundMode: updated.isRoundMode,
          terminology: updated.terminology,
          notes: updated.notes || '',
          rows: updated.rows,
          folderId: null,
        })
          .then((createdId) => {
            setActivePatternId(createdId);
            updateUserActivePattern(user.uid, createdId).catch(() => {});
          })
          .catch((err) => {
            setCloudError(err instanceof Error ? err.message : 'Failed to save pattern to cloud.');
          })
          .finally(() => {
            creatingDraftRef.current = false;
          });
        return;
      }

      // Optimistic UI update while syncing to Firestore
      setCloudPatterns((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      updateCloudPattern(user.uid, updated).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Failed to update pattern in cloud.');
      });
      return;
    }

    setLocalPatterns((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleUpdatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateKeyBinding = (stitchId: string, newKey: string) => {
    setKeyBindingsList((prev) => {
      const existing = prev.find((b) => b.stitchId === stitchId);
      if (existing) {
        return prev.map((b) => (b.stitchId === stitchId ? { ...b, key: newKey } : b));
      }
      return [...prev, { stitchId, key: newKey, label: stitchId }];
    });
  };

  const handleResetBindings = () => {
    const defaultList = STITCH_DEFINITIONS.map((s) => ({
      stitchId: s.id,
      key: s.defaultKey,
      label: s.abbrevUS,
    }));
    setKeyBindingsList(defaultList);
  };

  // --- File & Folder Manager Handlers (Cloud when signed in, Local when signed out) ---

  const handleOpenPattern = (patternId: string) => {
    setActivePatternId(patternId);
    if (user) {
      updateUserActivePattern(user.uid, patternId).catch(() => {});
    }
    setActiveTab('record');
  };

  const handleCreateFolder = async (
    name: string,
    parentId: string | null,
    color: FolderColor
  ) => {
    if (user) {
      await createCloudFolder(user.uid, { name, parentId, color });
      return;
    }
    const now = Date.now();
    const newFolder: Folder = {
      id: generateSafeId('folder'),
      name: sanitizeString(name, 100, 'New Folder') || 'New Folder',
      parentId,
      color: sanitizeFolderColor(color),
      createdAt: now,
      updatedAt: now,
    };
    setLocalFolders((prev) => [...prev, newFolder]);
  };

  const handleRenameFolder = async (
    folderId: string,
    name: string,
    color: FolderColor
  ) => {
    if (user) {
      await renameCloudFolder(user.uid, folderId, name, color);
      return;
    }
    const cleanName = sanitizeString(name, 100, 'Folder') || 'Folder';
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? { ...f, name: cleanName, color: sanitizeFolderColor(color), updatedAt: Date.now() }
          : f
      )
    );
  };

  const handleMoveFolder = async (folderId: string, targetParentId: string | null) => {
    if (user) {
      await moveCloudFolder(user.uid, folderId, targetParentId, cloudFolders);
      return;
    }
    if (!canMoveFolder(folderId, targetParentId, localFolders)) {
      throw new Error('Cannot move a folder into itself or one of its own subfolders.');
    }
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === folderId ? { ...f, parentId: targetParentId, updatedAt: Date.now() } : f
      )
    );
  };

  const handleCopyFolder = async (folderId: string, targetParentId: string | null) => {
    if (user) {
      await copyCloudFolder(user.uid, folderId, targetParentId, cloudFolders, cloudPatterns);
      return;
    }
    const plan = buildFolderCopyPlan(folderId, targetParentId, localFolders, localPatterns);
    if (plan.foldersToCreate.length === 0) {
      throw new Error('Source folder not found.');
    }
    const now = Date.now();
    const copiedFolders: Folder[] = plan.foldersToCreate.map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId,
      color: f.color,
      createdAt: now,
      updatedAt: now,
    }));
    const copiedPatterns: Pattern[] = plan.patternsToCreate.map((p) => ({
      ...p.sourcePattern,
      id: p.id,
      folderId: p.folderId,
      createdAt: now,
      updatedAt: now,
    }));
    setLocalFolders((prev) => [...prev, ...copiedFolders]);
    if (copiedPatterns.length > 0) {
      setLocalPatterns((prev) => [...copiedPatterns, ...prev]);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (user) {
      await deleteCloudFolder(user.uid, folderId, cloudFolders, cloudPatterns);
      return;
    }
    const plan = buildFolderDeletePlan(folderId, localFolders, localPatterns);
    const deletedFolders = new Set(plan.folderIds);
    const deletedPatterns = new Set(plan.patternIds);
    setLocalFolders((prev) => prev.filter((f) => !deletedFolders.has(f.id)));
    setLocalPatterns((prev) => prev.filter((p) => !deletedPatterns.has(p.id)));
  };

  const handleCreatePattern = async (input: {
    title: string;
    hookSize: string;
    yarnWeight: string;
    isRoundMode: boolean;
    folderId: string | null;
  }) => {
    if (user) {
      const id = await createCloudPattern(user.uid, {
        title: input.title,
        author: user.displayName || '',
        hookSize: input.hookSize,
        yarnWeight: input.yarnWeight,
        isRoundMode: input.isRoundMode,
        terminology: preferences.terminology,
        notes: '',
        rows: [],
        folderId: input.folderId,
      });
      setActivePatternId(id);
      updateUserActivePattern(user.uid, id).catch(() => {});
      setActiveTab('record');
      return;
    }

    const now = Date.now();
    const newPattern: Pattern = {
      id: generateSafeId('pattern'),
      folderId: input.folderId,
      title: sanitizeString(input.title, 120, 'Untitled Pattern') || 'Untitled Pattern',
      author: '',
      hookSize: sanitizeString(input.hookSize, 60, ''),
      yarnWeight: sanitizeString(input.yarnWeight, 60, ''),
      isRoundMode: input.isRoundMode,
      terminology: preferences.terminology,
      notes: '',
      rows: [],
      createdAt: now,
      updatedAt: now,
    };
    setLocalPatterns((prev) => [newPattern, ...prev]);
    setActivePatternId(newPattern.id);
    setActiveTab('record');
  };

  const handleRenamePattern = async (patternId: string, title: string) => {
    const cleanTitle = sanitizeString(title, 120, 'Untitled Pattern') || 'Untitled Pattern';
    if (user) {
      const existing = cloudPatterns.find((p) => p.id === patternId);
      if (!existing) return;
      await updateCloudPattern(user.uid, { ...existing, title: cleanTitle });
      return;
    }
    setLocalPatterns((prev) =>
      prev.map((p) => (p.id === patternId ? { ...p, title: cleanTitle, updatedAt: Date.now() } : p))
    );
  };

  const handleMovePattern = async (patternId: string, targetFolderId: string | null) => {
    if (user) {
      await moveCloudPattern(user.uid, patternId, targetFolderId);
      return;
    }
    setLocalPatterns((prev) =>
      prev.map((p) =>
        p.id === patternId ? { ...p, folderId: targetFolderId, updatedAt: Date.now() } : p
      )
    );
  };

  const handleCopyPattern = async (patternId: string, targetFolderId: string | null) => {
    if (user) {
      const existing = cloudPatterns.find((p) => p.id === patternId);
      if (!existing) return;
      await copyCloudPattern(user.uid, existing, targetFolderId);
      return;
    }
    const existing = localPatterns.find((p) => p.id === patternId);
    if (!existing) return;
    const sameFolder = (existing.folderId ?? null) === targetFolderId;
    const now = Date.now();
    const copy: Pattern = {
      ...existing,
      id: generateSafeId('pattern'),
      folderId: targetFolderId,
      title: sameFolder ? `${existing.title} (Copy)` : existing.title,
      createdAt: now,
      updatedAt: now,
    };
    setLocalPatterns((prev) => [copy, ...prev]);
  };

  const handleDeletePattern = async (patternId: string) => {
    if (user) {
      await deleteCloudPattern(user.uid, patternId);
      return;
    }
    setLocalPatterns((prev) => {
      const remaining = prev.filter((p) => p.id !== patternId);
      if (activePatternId === patternId && remaining.length > 0) {
        setActivePatternId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleUploadLocalPatterns = async (targetFolderId: string | null) => {
    if (!user || localPatterns.length === 0) return;
    const ids = await uploadLocalPatternsToCloud(user.uid, localPatterns, targetFolderId);
    if (ids.length > 0) {
      setActivePatternId(ids[0]);
      updateUserActivePattern(user.uid, ids[0]).catch(() => {});
    }
  };

  const handleLoadStarterTemplates = async (targetFolderId: string | null) => {
    if (user) {
      const ids = await uploadLocalPatternsToCloud(user.uid, STARTER_PATTERNS, targetFolderId);
      if (ids.length > 0) {
        setActivePatternId(ids[0]);
        updateUserActivePattern(user.uid, ids[0]).catch(() => {});
      }
      return;
    }
    const now = Date.now();
    const cloned = STARTER_PATTERNS.map((pat) => ({
      ...pat,
      id: generateSafeId('pattern'),
      folderId: targetFolderId,
      createdAt: now,
      updatedAt: now,
    }));
    setLocalPatterns((prev) => [...cloned, ...prev]);
    if (cloned[0]) setActivePatternId(cloned[0].id);
  };

  const handleImportPatternsJson = async (
    imported: Pattern[],
    targetFolderId: string | null
  ) => {
    if (user) {
      const ids = await uploadLocalPatternsToCloud(user.uid, imported, targetFolderId);
      if (ids.length > 0) {
        setActivePatternId(ids[0]);
        updateUserActivePattern(user.uid, ids[0]).catch(() => {});
      }
      return;
    }
    const now = Date.now();
    const cloned: Pattern[] = imported.map((pat) => ({
      ...pat,
      id: generateSafeId('pattern'),
      folderId: targetFolderId,
      createdAt: now,
      updatedAt: now,
    }));
    setLocalPatterns((prev) => [...cloned, ...prev]);
    if (cloned[0]) setActivePatternId(cloned[0].id);
  };

  return (
    <div className="min-h-screen bg-stone-100/60 flex flex-col selection:bg-orange-200 selection:text-orange-950 font-sans">
      <Header
        pattern={activePattern}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
        user={user}
        authReady={authReady}
        onSignIn={() => {
          handleSignIn().catch((err) => {
            setCloudError(err instanceof Error ? err.message : 'Google Sign-In failed.');
          });
        }}
      />

      {cloudError && activeTab !== 'files' && (
        <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 pt-2">
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs text-red-800 flex items-center justify-between gap-2">
            <span>{cloudError}</span>
            <button
              type="button"
              onClick={() => setCloudError(null)}
              className="font-bold underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className={`flex-1 ${activeTab === 'record' ? 'pb-0 lg:pb-12' : 'pb-12'}`}>
        {activeTab === 'files' && (
          <FileManager
            user={user}
            authReady={authReady}
            cloudLoading={cloudLoading}
            folders={folders}
            patterns={patterns}
            activePatternId={activePattern.id}
            localPatternCount={localPatterns.length}
            terminology={preferences.terminology}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenPattern={handleOpenPattern}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onMoveFolder={handleMoveFolder}
            onCopyFolder={handleCopyFolder}
            onDeleteFolder={handleDeleteFolder}
            onCreatePattern={handleCreatePattern}
            onRenamePattern={handleRenamePattern}
            onMovePattern={handleMovePattern}
            onCopyPattern={handleCopyPattern}
            onDeletePattern={handleDeletePattern}
            onUploadLocalPatterns={handleUploadLocalPatterns}
            onLoadStarterTemplates={handleLoadStarterTemplates}
            onImportPatternsJson={handleImportPatternsJson}
          />
        )}

        {activeTab === 'record' && (
          <RecordMode
            pattern={activePattern}
            onUpdatePattern={handleUpdateActivePattern}
            onSwitchToPlayback={() => setActiveTab('playback')}
            preferences={preferences}
            keyBindings={keyBindingsMap}
          />
        )}

        {activeTab === 'playback' && (
          <PlaybackMode
            pattern={activePattern}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onSwitchToRecord={() => setActiveTab('record')}
          />
        )}

        {activeTab === 'notation' && (
          <PatternNotationView
            pattern={activePattern}
            onUpdatePattern={handleUpdateActivePattern}
            onSwitchToPlayback={() => setActiveTab('playback')}
            terminology={preferences.terminology}
          />
        )}

        {activeTab === 'hardware' && (
          <MacroPadGuide
            keyBindings={keyBindingsMap}
            onUpdateKeyBinding={handleUpdateKeyBinding}
            onResetBindings={handleResetBindings}
            terminology={preferences.terminology}
          />
        )}
      </main>

      <OfflineIndicator />
    </div>
  );
}
